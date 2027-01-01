package room

import (
	"path/filepath"
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
)

// soloRoom: a connected host alone in the lobby.
func soloRoom(t *testing.T, cfg Config) (*Manager, *Room, protocol.SeatResponse, *fakeConn) {
	t.Helper()
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	r, _ := m.Get(host.Code)
	hc := &fakeConn{}
	r.Attach(host.Token, hc)
	return m, r, host, hc
}

func addBot(t *testing.T, r *Room, who string) error {
	t.Helper()
	return r.Handle(who, protocol.ClientMessage{Type: protocol.MsgAddBot})
}

func TestHostAddsAndRemovesBots(t *testing.T) {
	m, r, host, hc := soloRoom(t, slowCfg())
	guest, _ := m.Join(host.Code, "Guest")
	if err := addBot(t, r, guest.PlayerID); err != ErrNotHost {
		t.Fatalf("guest adding a bot: %v", err)
	}
	for range MaxPlayers - 2 {
		if err := addBot(t, r, host.PlayerID); err != nil {
			t.Fatal(err)
		}
	}
	if err := addBot(t, r, host.PlayerID); err != ErrRoomFull {
		t.Fatalf("adding past the limit: %v", err)
	}
	v := hc.lastState(t)
	bots := 0
	names := map[string]bool{}
	for _, p := range v.Players {
		names[p.Name] = true
		if p.Bot {
			bots++
			if !p.Connected {
				t.Fatalf("bots always show as present: %+v", p)
			}
		}
	}
	if bots != MaxPlayers-2 || len(names) != MaxPlayers {
		t.Fatalf("want %d bots with unique names: %+v", MaxPlayers-2, v.Players)
	}

	// Kick removes a bot and frees the seat.
	botID := v.Players[2].ID
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgKick, PlayerID: botID}); err != nil {
		t.Fatal(err)
	}
	if got := len(hc.lastState(t).Players); got != MaxPlayers-1 {
		t.Fatalf("%d players after removing a bot", got)
	}
}

func TestSoloGameAgainstBotsPlaysOut(t *testing.T) {
	cfg := slowCfg()
	// The human is slow (the server plays for them); bots are quick.
	cfg.DraftTimeout, cfg.PickTimeout, cfg.TurnTimeout, cfg.RaceEndDelay = 40*time.Millisecond, 40*time.Millisecond, 40*time.Millisecond, time.Millisecond
	cfg.AsideTimeout = 40 * time.Millisecond // Echo may ask the human during a bot's turn
	cfg.BotDelay = time.Millisecond
	_, r, host, hc := soloRoom(t, cfg)
	addBot(t, r, host.PlayerID)
	addBot(t, r, host.PlayerID)
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatalf("one person and bots should be able to start: %v", err)
	}
	waitForLong(t, "the match to finish", func() bool { return phase(r) == protocol.PhaseMatchEnd })

	v := hc.lastState(t)
	isBot := map[string]bool{}
	for _, p := range v.Players {
		isBot[p.ID] = p.Bot
	}
	// Bots move themselves (not via the timeout), the human via the timeout.
	if !hc.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvDrafted && isBot[e.PlayerID] && !e.Auto }) {
		t.Fatal("bots should draft on their own")
	}
	drafted, deal := 0, engine.PicksPerDeal*len(v.Players)
	if hc.sawEvent(func(e engine.Event) bool {
		// Forced choices don't count: the last racer of each deal, and
		// everyone's pick for the last race.
		if e.Type == engine.EvDrafted {
			if drafted++; drafted%deal == 0 {
				return false
			}
		}
		if isBot[e.PlayerID] && e.Auto && e.Type != engine.EvPicked {
			t.Logf("auto bot event: %+v", e)
			return true
		}
		return false
	}) {
		t.Fatal("a bot was played by the timeout")
	}
}

func TestBotsWaitForHumansButNotTheOtherWayRound(t *testing.T) {
	cfg := slowCfg()
	cfg.BotDelay = time.Millisecond
	_, r, host, _ := soloRoom(t, cfg)
	addBot(t, r, host.PlayerID)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	// Bots draft at once when it's their turn; the human's turn waits for them.
	waitFor(t, "the draft to reach the human", func() bool {
		w := waitingOn(r)
		return len(w) == 1 && w[0] == host.PlayerID
	})
	time.Sleep(20 * time.Millisecond)
	if w := waitingOn(r); len(w) != 1 || w[0] != host.PlayerID {
		t.Fatalf("a bot moved for the human: waiting on %v", w)
	}
}

func TestRoomWithOnlyBotsCloses(t *testing.T) {
	m, r, host, _ := soloRoom(t, slowCfg())
	guest, _ := m.Join(host.Code, "Guest")
	addBot(t, r, host.PlayerID)
	// Host leaves: the human guest becomes host, not the bot.
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgLeave}); err != nil {
		t.Fatal(err)
	}
	r.mu.Lock()
	newHost := r.hostID
	r.mu.Unlock()
	if newHost != guest.PlayerID {
		t.Fatalf("host passed to %s, want the guest", newHost)
	}
	// Last human leaves: the room closes even though a bot is seated.
	r.Handle(guest.PlayerID, protocol.ClientMessage{Type: protocol.MsgLeave})
	waitFor(t, "the room to close", func() bool { _, err := m.Get(host.Code); return err != nil })
}

func TestBotsSurviveARestart(t *testing.T) {
	cfg := slowCfg()
	m1, r, host, _ := soloRoom(t, cfg)
	addBot(t, r, host.PlayerID)
	path := filepath.Join(t.TempDir(), "rooms.json")
	if _, err := m1.SaveTo(path); err != nil {
		t.Fatal(err)
	}
	m1.Suspend()
	m2 := NewManager(cfg)
	m2.LoadFrom(path)
	r2, err := m2.Get(host.Code)
	if err != nil {
		t.Fatal(err)
	}
	c := &fakeConn{}
	r2.Attach(host.Token, c)
	if v := c.lastState(t); len(v.Players) != 2 || !v.Players[1].Bot {
		t.Fatalf("bot lost across restart: %+v", v.Players)
	}
}

func waitForLong(t *testing.T, what string, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(30 * time.Second)
	for !cond() {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestAgainstBotsStartsWhenTheHostArrives(t *testing.T) {
	m := NewManager(slowCfg())
	host, _ := m.Create("Host")
	m.AgainstBots(host, 3)
	r, _ := m.Get(host.Code)
	if r.match != nil {
		t.Fatal("started before the host was there, who would miss their pick")
	}
	hc := &fakeConn{}
	if _, _, err := r.Attach(host.Token, hc); err != nil {
		t.Fatal(err)
	}
	if v := hc.lastState(t); v.Phase != protocol.Phase(engine.PhaseDraft) || len(v.Players) != 4 {
		t.Fatalf("phase %s with %d players, want the draft with 4", v.Phase, len(v.Players))
	}
}

func TestAgainstTooManyBots(t *testing.T) {
	m := NewManager(slowCfg())
	host, _ := m.Create("Host")
	m.AgainstBots(host, 99)
	if r, _ := m.Get(host.Code); len(r.players) != MaxPlayers {
		t.Fatalf("%d players", len(r.players))
	}
}

func TestNoMoreRoomsThanFit(t *testing.T) {
	cfg := slowCfg()
	cfg.MaxRooms = 1
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	if _, err := m.Create("Late"); err != ErrBusy {
		t.Fatalf("second room: %v", err)
	}
	m.remove(host.Code)
	if _, err := m.Create("Late"); err != nil {
		t.Fatal(err)
	}
}

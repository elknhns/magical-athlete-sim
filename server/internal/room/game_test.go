package room

import (
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
)

// twoPlayerRoom returns a room with a connected host and guest.
func twoPlayerRoom(t *testing.T, cfg Config) (*Room, protocol.SeatResponse, protocol.SeatResponse, *fakeConn, *fakeConn) {
	t.Helper()
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	guest, _ := m.Join(host.Code, "Guest")
	r, _ := m.Get(host.Code)
	hc, gc := &fakeConn{}, &fakeConn{}
	r.Attach(host.Token, hc)
	r.Attach(guest.Token, gc)
	return r, host, guest, hc, gc
}

func activeID(r *Room) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	if a := r.match.Active(); a != nil {
		return a.PlayerID
	}
	return ""
}

func phase(r *Room) protocol.Phase { return r.Summary().Phase }

func waitFor(t *testing.T, what string, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for !cond() {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
		time.Sleep(2 * time.Millisecond)
	}
}

func (c *fakeConn) sawEvent(pred func(engine.Event) bool) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, m := range c.msgs {
		for _, e := range m.Events {
			if pred(e) {
				return true
			}
		}
	}
	return false
}

func TestStartCreatesMatchAndOnlyActivePlayerRolls(t *testing.T) {
	cfg := testCfg(time.Hour, time.Hour)
	cfg.TurnTimeout = time.Hour
	r, host, guest, hc, _ := twoPlayerRoom(t, cfg)

	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	v := hc.lastState(t)
	if v.Phase != protocol.PhaseRacing || v.Match == nil {
		t.Fatalf("expected a race, got %+v", v)
	}
	if v.Match.Race != 1 || v.Match.TotalRaces != 4 || len(v.Match.Runners) != 2 || len(v.Match.Roster) != 8 {
		t.Fatalf("bad match view: %+v", v.Match)
	}
	if v.Match.TimeLeftMs <= 0 {
		t.Fatal("the turn timer should be visible to clients")
	}

	active := activeID(r)
	waiting := guest.PlayerID
	if active == guest.PlayerID {
		waiting = host.PlayerID
	}
	if err := r.Handle(waiting, protocol.ClientMessage{Type: protocol.MsgRoll}); err != engine.ErrNotYourTurn {
		t.Fatalf("out-of-turn roll: got %v", err)
	}
	if err := r.Handle(active, protocol.ClientMessage{Type: protocol.MsgRoll}); err != nil {
		t.Fatal(err)
	}
	if !hc.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvRolled && e.PlayerID == active && !e.Auto }) {
		t.Fatal("everyone should see the roll event")
	}
	if activeID(r) != waiting {
		t.Fatal("turn should pass on")
	}
}

func TestSlowPlayerIsAutoRolled(t *testing.T) {
	cfg := testCfg(time.Hour, time.Hour)
	cfg.TurnTimeout = 20 * time.Millisecond
	r, host, _, hc, _ := twoPlayerRoom(t, cfg)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	waitFor(t, "an auto-roll", func() bool {
		return hc.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvRolled && e.Auto })
	})
}

func TestMatchPlaysOutWhenEveryoneIsOffline(t *testing.T) {
	cfg := testCfg(time.Hour, time.Hour)
	cfg.TurnTimeout = time.Hour // only the offline timer should fire
	cfg.OfflineTurnTimeout = time.Millisecond
	cfg.RaceEndDelay = time.Millisecond
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	m.Join(host.Code, "Guest") // never connects
	r, _ := m.Get(host.Code)
	_, detach, _ := r.Attach(host.Token, &fakeConn{})
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	detach() // host's wifi drops mid-game

	waitFor(t, "the match to finish on its own", func() bool { return phase(r) == protocol.PhaseMatchEnd })

	// Seats survive the whole match even though nobody was connected.
	c := &fakeConn{}
	if _, _, err := r.Attach(host.Token, c); err != nil {
		t.Fatalf("host should be able to come back: %v", err)
	}
	if v := c.lastState(t); len(v.Players) != 2 || len(v.Match.Winners) == 0 {
		t.Fatalf("unexpected final view: %+v", v)
	}
}

func TestRaceEndNextRaceAndBackToLobby(t *testing.T) {
	cfg := testCfg(time.Hour, time.Hour)
	cfg.TurnTimeout, cfg.RaceEndDelay = time.Hour, time.Hour
	cfg.Seed = 99
	r, host, guest, hc, _ := twoPlayerRoom(t, cfg)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})

	rollUntil := func(p protocol.Phase) {
		for phase(r) == protocol.PhaseRacing {
			if err := r.Handle(activeID(r), protocol.ClientMessage{Type: protocol.MsgRoll}); err != nil {
				t.Fatal(err)
			}
		}
		if phase(r) != p {
			t.Fatalf("phase %s, want %s", phase(r), p)
		}
	}

	rollUntil(protocol.PhaseRaceEnd)
	if v := hc.lastState(t); len(v.Match.Results) != 1 || v.Match.TimeLeftMs <= 0 {
		t.Fatalf("results screen should show race 1 and a countdown: %+v", v.Match)
	}
	if err := r.Handle(guest.PlayerID, protocol.ClientMessage{Type: protocol.MsgNextRace}); err != ErrNotHost {
		t.Fatalf("guest next race: got %v", err)
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgBackToLobby}); err == nil {
		t.Fatal("can't go back to the lobby mid-match")
	}

	for race := 2; race <= 4; race++ {
		if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgNextRace}); err != nil {
			t.Fatal(err)
		}
		if hc.lastState(t).Match.Race != race {
			t.Fatalf("expected race %d", race)
		}
		if race < 4 {
			rollUntil(protocol.PhaseRaceEnd)
		}
	}
	rollUntil(protocol.PhaseMatchEnd)
	if !hc.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvMatchEnded && len(e.Winners) > 0 }) {
		t.Fatal("match end should announce the winners")
	}
	if v := hc.lastState(t); v.Match.TimeLeftMs != 0 {
		t.Fatal("no timer after the match")
	}

	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgBackToLobby}); err != nil {
		t.Fatal(err)
	}
	if v := hc.lastState(t); v.Phase != protocol.PhaseLobby || v.Match != nil || len(v.Players) != 2 {
		t.Fatalf("should be back in the lobby with the same players: %+v", v)
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatalf("rematch should start: %v", err)
	}
}

func TestReconnectingActivePlayerGetsFullTurn(t *testing.T) {
	cfg := testCfg(time.Hour, time.Hour)
	cfg.TurnTimeout = time.Hour
	cfg.OfflineTurnTimeout = 150 * time.Millisecond
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	guest, _ := m.Join(host.Code, "Guest")
	r, _ := m.Get(host.Code)
	_, detachHost, _ := r.Attach(host.Token, &fakeConn{})
	_, detachGuest, _ := r.Attach(guest.Token, &fakeConn{})
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})

	active := activeID(r)
	token, detach := host.Token, detachHost
	if active == guest.PlayerID {
		token, detach = guest.Token, detachGuest
	}
	detach() // timer shortens to 150ms...
	c := &fakeConn{}
	r.Attach(token, c) // ...but they're back right away
	time.Sleep(300 * time.Millisecond)
	if c.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvRolled }) {
		t.Fatal("a reconnected player must not be auto-rolled on the short offline timer")
	}
}

package room

import (
	"testing"
	"time"

	"github.com/mythmarathon/content"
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
	ready(t, r, guest)
	return r, host, guest, hc, gc
}

// ready: these players are, which the host needs before starting.
func ready(t *testing.T, r *Room, seats ...protocol.SeatResponse) {
	t.Helper()
	for _, s := range seats {
		if err := r.Handle(s.PlayerID, protocol.ClientMessage{Type: protocol.MsgReady, Ready: true}); err != nil {
			t.Fatal(err)
		}
	}
}

// slowCfg: no timer fires during a test unless the test shortens it.
func slowCfg() Config {
	cfg := testCfg(time.Hour, time.Hour)
	cfg.DraftTimeout, cfg.PickTimeout, cfg.TurnTimeout, cfg.RaceEndDelay = time.Hour, time.Hour, time.Hour, time.Hour
	return cfg
}

func waitingOn(r *Room) []string {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.match.WaitingOn()
}

func phase(r *Room) protocol.Phase { return r.Summary().Phase }

// move makes one sensible move through Handle, as a client would.
func move(t *testing.T, r *Room, host string) {
	t.Helper()
	r.mu.Lock()
	m := r.match
	var who string
	var msg protocol.ClientMessage
	switch m.Phase {
	case engine.PhaseDraft:
		who, msg = m.Drafter(), protocol.ClientMessage{Type: protocol.MsgDraftPick, RacerID: m.Draft.Pool[0]}
	case engine.PhaseSecretPick:
		who = m.WaitingOn()[0]
		for _, p := range m.Players {
			if p.ID == who {
				for _, id := range p.Racers {
					if !contains(p.Used, id) {
						msg = protocol.ClientMessage{Type: protocol.MsgSecretPick, RacerID: id}
						break
					}
				}
			}
		}
	case engine.PhaseRacing:
		who, msg = m.Active().PlayerID, protocol.ClientMessage{Type: protocol.MsgRoll}
		if d := m.Race.Decision; d != nil {
			who, msg = d.PlayerID, protocol.ClientMessage{Type: protocol.MsgDecide, Use: true, RacerID: append(d.Targets, "")[0]}
		}
	case engine.PhaseRaceEnd:
		who, msg = r.waitingLocked()[0], protocol.ClientMessage{Type: protocol.MsgReady, Ready: true}
	}
	r.mu.Unlock()
	if err := r.Handle(who, msg); err != nil {
		t.Fatalf("%s %+v: %v", who, msg, err)
	}
}

func contains(ids []string, id string) bool {
	for _, x := range ids {
		if x == id {
			return true
		}
	}
	return false
}

func playUntil(t *testing.T, r *Room, host string, p protocol.Phase) {
	t.Helper()
	for guard := 0; phase(r) != p; guard++ {
		if guard > 5000 {
			t.Fatalf("never reached %s", p)
		}
		move(t, r, host)
	}
}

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

func TestStartOpensDraftAndOnlyDrafterPicks(t *testing.T) {
	r, host, guest, hc, _ := twoPlayerRoom(t, slowCfg())
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	v := hc.lastState(t)
	if v.Phase != protocol.PhaseDraft || v.Match.Draft == nil || len(v.Match.Draft.Pool) != 4 || len(v.Match.Draft.Order) != 8 {
		t.Fatalf("expected an 8-pick draft with 4 racers dealt: %+v", v.Match)
	}
	if v.Match.TimeLeftMs <= 0 || v.Match.TimerMs != time.Hour.Milliseconds() || len(v.Match.Roster) != len(content.Racers) {
		t.Fatal("draft needs a visible timer (time left and full length) and the full roster")
	}
	if v.Match.Runners == nil {
		t.Fatal("runners must be an empty list, not null, before the first race")
	}

	drafter := v.Match.Draft.DrafterID
	other := guest.PlayerID
	if drafter == guest.PlayerID {
		other = host.PlayerID
	}
	racer := v.Match.Draft.Pool[3]
	if err := r.Handle(other, protocol.ClientMessage{Type: protocol.MsgDraftPick, RacerID: racer}); err != engine.ErrNotYourTurn {
		t.Fatalf("out-of-turn draft: %v", err)
	}
	if err := r.Handle(drafter, protocol.ClientMessage{Type: protocol.MsgDraftPick, RacerID: racer}); err != nil {
		t.Fatal(err)
	}
	v = hc.lastState(t)
	if contains(v.Match.Draft.Pool, racer) || v.Match.Draft.DrafterID != other {
		t.Fatalf("racer should leave the pool and the turn pass (snake: B then B): %+v", v.Match.Draft)
	}
}

func TestSecretPicksAreHiddenUntilReveal(t *testing.T) {
	r, host, guest, hc, gc := twoPlayerRoom(t, slowCfg())
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	playUntil(t, r, host.PlayerID, protocol.PhaseSecretPick)

	mine := hc.lastState(t).Match.Players
	var hostRacer string
	for _, p := range mine {
		if p.ID == host.PlayerID {
			hostRacer = p.Racers[1]
		}
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgSecretPick, RacerID: hostRacer}); err != nil {
		t.Fatal(err)
	}

	hv, gv := hc.lastState(t).Match, gc.lastState(t).Match
	if hv.YourPick != hostRacer {
		t.Fatalf("host should see their own pick, got %q", hv.YourPick)
	}
	if gv.YourPick != "" || !contains(gv.Picked, host.PlayerID) {
		t.Fatalf("guest should see that the host locked in, but not what: %+v", gv)
	}
	if gc.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvPicked && e.RacerID != "" }) {
		t.Fatal("a picked event leaked the racer")
	}

	move(t, r, host.PlayerID) // guest picks → reveal
	if !gc.sawEvent(func(e engine.Event) bool {
		return e.Type == engine.EvRevealed && len(e.Picks) == 2 && contains([]string{e.Picks[0].RacerID, e.Picks[1].RacerID}, hostRacer)
	}) {
		t.Fatal("the reveal should show everyone's pick")
	}
	if phase(r) != protocol.PhaseRacing || waitingOn(r) == nil {
		t.Fatal("race should start after the reveal")
	}
	_ = guest
}

func TestTimersDraftPickAndRollForSlowPlayers(t *testing.T) {
	cfg := slowCfg()
	cfg.DraftTimeout, cfg.PickTimeout, cfg.TurnTimeout = 5*time.Millisecond, 5*time.Millisecond, 5*time.Millisecond
	r, host, _, hc, _ := twoPlayerRoom(t, cfg)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	for _, want := range []engine.EventType{engine.EvDrafted, engine.EvPicked, engine.EvRolled} {
		waitFor(t, "an auto "+string(want), func() bool {
			return hc.sawEvent(func(e engine.Event) bool { return e.Type == want && e.Auto })
		})
	}
}

func TestOneSlowPickerKeepsTheSharedDeadline(t *testing.T) {
	cfg := slowCfg()
	cfg.PickTimeout = 300 * time.Millisecond
	r, host, guest, hc, _ := twoPlayerRoom(t, cfg)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	playUntil(t, r, host.PlayerID, protocol.PhaseSecretPick)
	time.Sleep(150 * time.Millisecond)
	// Host locks in; the guest must not get a fresh 300ms.
	for _, p := range hc.lastState(t).Match.Players {
		if p.ID == host.PlayerID {
			r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgSecretPick, RacerID: p.Racers[0]})
		}
	}
	if left := hc.lastState(t).Match.TimeLeftMs; left > 200 {
		t.Fatalf("deadline was reset: %dms left", left)
	}
	waitFor(t, "the guest to be auto-picked", func() bool {
		return hc.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvPicked && e.PlayerID == guest.PlayerID && e.Auto })
	})
}

func TestMatchPlaysOutWhenEveryoneIsOffline(t *testing.T) {
	cfg := slowCfg()
	cfg.OfflineTurnTimeout = time.Millisecond
	cfg.RaceEndDelay = time.Millisecond
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	guest, _ := m.Join(host.Code, "Guest")
	r, _ := m.Get(host.Code)
	_, detach, _ := r.Attach(host.Token, &fakeConn{})
	_, detachGuest, _ := r.Attach(guest.Token, &fakeConn{})
	ready(t, r, guest)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	detach() // everyone's wifi drops during the draft
	detachGuest()

	waitFor(t, "the match to finish on its own", func() bool { return phase(r) == protocol.PhaseMatchEnd })

	c := &fakeConn{}
	if _, _, err := r.Attach(host.Token, c); err != nil {
		t.Fatalf("host should be able to come back: %v", err)
	}
	if v := c.lastState(t); len(v.Players) != 2 || len(v.Match.Winners) == 0 {
		t.Fatalf("unexpected final view: %+v", v)
	}
}

func TestRaceEndNextRaceAndBackToLobby(t *testing.T) {
	cfg := slowCfg()
	cfg.Seed = 99
	r, host, guest, hc, _ := twoPlayerRoom(t, cfg)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})

	playUntil(t, r, host.PlayerID, protocol.PhaseRaceEnd)
	if v := hc.lastState(t); len(v.Match.Results) != 1 || v.Match.TimeLeftMs <= 0 {
		t.Fatalf("results screen should show race 1 and a countdown: %+v", v.Match)
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgBackToLobby}); err == nil {
		t.Fatal("can't go back to the lobby mid-match")
	}
	ready(t, r, host)
	if v := hc.lastState(t); v.Phase != protocol.PhaseRaceEnd || !v.Players[0].Ready || v.Players[1].Ready {
		t.Fatalf("the next race should wait for the guest: %s %+v", v.Phase, v.Players)
	}
	ready(t, r, guest)
	if v := hc.lastState(t); v.Phase != protocol.PhaseSecretPick || v.Match.Race != 2 {
		t.Fatalf("next race should open picks for race 2: %s race %d", v.Phase, v.Match.Race)
	}

	playUntil(t, r, host.PlayerID, protocol.PhaseMatchEnd)
	if !hc.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvMatchEnded && len(e.Winners) > 0 }) {
		t.Fatal("match end should announce the winners")
	}
	if v := hc.lastState(t); v.Match.TimeLeftMs != 0 || len(v.Match.Results) != 4 {
		t.Fatalf("4 results and no timer after the match: %+v", v.Match)
	}

	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgBackToLobby}); err != nil {
		t.Fatal(err)
	}
	if v := hc.lastState(t); v.Phase != protocol.PhaseLobby || v.Match != nil || len(v.Players) != 2 {
		t.Fatalf("should be back in the lobby with the same players: %+v", v)
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != ErrNotReady {
		t.Fatalf("a rematch needs everyone ready again: got %v", err)
	}
	ready(t, r, guest)
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatalf("rematch should start: %v", err)
	}
}

func TestReconnectingPlayerGetsFullTimer(t *testing.T) {
	cfg := slowCfg()
	cfg.OfflineTurnTimeout = 150 * time.Millisecond
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	guest, _ := m.Join(host.Code, "Guest")
	r, _ := m.Get(host.Code)
	_, detachHost, _ := r.Attach(host.Token, &fakeConn{})
	_, detachGuest, _ := r.Attach(guest.Token, &fakeConn{})
	ready(t, r, guest)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})

	drafter := waitingOn(r)[0]
	token, detach := host.Token, detachHost
	if drafter == guest.PlayerID {
		token, detach = guest.Token, detachGuest
	}
	detach() // timer shortens to 150ms...
	c := &fakeConn{}
	r.Attach(token, c) // ...but they're back right away
	time.Sleep(300 * time.Millisecond)
	if c.sawEvent(func(e engine.Event) bool { return e.Type == engine.EvDrafted }) {
		t.Fatal("a reconnected player must not be auto-drafted on the short offline timer")
	}
}

func TestHostChoosesTheSettings(t *testing.T) {
	r, host, guest, _, gc := twoPlayerRoom(t, slowCfg())
	if v := gc.lastState(t); v.Settings.BoardMode != engine.BoardModeOne || len(v.Settings.Boards) != 1 {
		t.Fatalf("defaults: %+v", v.Settings)
	}
	set := engine.Settings{BoardMode: engine.BoardModeRotate, Boards: []string{"sungai", "crossroads"}, Packs: []content.Pack{content.PackNusantara}}
	msg := protocol.ClientMessage{Type: protocol.MsgSettings, Settings: &set}
	if err := r.Handle(guest.PlayerID, msg); err != ErrNotHost {
		t.Fatalf("guest: %v", err)
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgSettings, Settings: &engine.Settings{}}); err != engine.ErrSettings {
		t.Fatalf("nonsense: %v", err)
	}
	if err := r.Handle(host.PlayerID, msg); err != nil {
		t.Fatal(err)
	}
	if v := gc.lastState(t); v.Settings.BoardMode != engine.BoardModeRotate || len(v.Settings.Packs) != 1 {
		t.Fatalf("everyone should see the choice: %+v", v.Settings)
	}
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	if d := r.match.Draft; len(d.Deck)+len(d.Pool) != 39 {
		t.Fatalf("the pack should be in the draft: %d", len(d.Deck)+len(d.Pool))
	}
	if err := r.Handle(host.PlayerID, msg); err != ErrNotInLobby {
		t.Fatalf("mid-match: %v", err)
	}
	playUntil(t, r, host.PlayerID, protocol.PhaseSecretPick)
	if v := gc.lastState(t); v.Match.Board != "sungai" {
		t.Fatalf("the board shows before the pick: %q", v.Match.Board)
	}
}

func TestPromptsOnSomeoneElsesTurnAreShort(t *testing.T) {
	cfg := slowCfg()
	cfg.AsideTimeout = 30 * time.Minute
	r, host, _, hc, _ := twoPlayerRoom(t, cfg)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	playUntil(t, r, host.PlayerID, protocol.PhaseRacing)
	active := r.match.Active().PlayerID
	other := r.match.Players[0].ID
	if other == active {
		other = r.match.Players[1].ID
	}
	check := func(player string, want time.Duration) {
		t.Helper()
		r.mu.Lock()
		r.match.Race.Decision = &engine.Decision{PlayerID: player, Kind: engine.DecideEcho}
		r.scheduleLocked()
		r.broadcastLocked(nil)
		r.mu.Unlock()
		if got := hc.lastState(t).Match.TimerMs; got != want.Milliseconds() {
			t.Errorf("timer %d ms, want %v", got, want)
		}
	}
	check(other, 30*time.Minute)
	check(active, time.Hour)
}

// Somebody who left doesn't hold up the next race for long.
func TestNextRaceDoesNotWaitForWhoeverLeft(t *testing.T) {
	cfg := slowCfg()
	cfg.OfflineTurnTimeout = 5 * time.Millisecond
	m := NewManager(cfg)
	host, _ := m.Create("Host")
	guest, _ := m.Join(host.Code, "Guest")
	r, _ := m.Get(host.Code)
	r.Attach(host.Token, &fakeConn{})
	_, detach, _ := r.Attach(guest.Token, &fakeConn{})
	ready(t, r, guest)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	playUntil(t, r, host.PlayerID, protocol.PhaseRaceEnd)
	detach()
	time.Sleep(20 * time.Millisecond)
	if phase(r) != protocol.PhaseRaceEnd {
		t.Fatal("the host is still looking at the results")
	}
	ready(t, r, host)
	waitFor(t, "the next race", func() bool { return phase(r) != protocol.PhaseRaceEnd })
}

func TestOnlyMunchausensPlayerLearnsHisRoll(t *testing.T) {
	r, host, guest, hc, gc := twoPlayerRoom(t, slowCfg())
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	r.mu.Lock()
	r.match.Phase = engine.PhaseRacing
	r.match.Race = engine.Race{Number: 1, Board: "meadow-run", Runners: []engine.Runner{
		{RacerID: "munchausen", PlayerID: host.PlayerID}, {RacerID: "hermes", PlayerID: guest.PlayerID, Pos: 5},
	}}
	r.mu.Unlock()
	watcher := &fakeConn{}
	r.mu.Lock()
	r.watchers[1] = watcher
	r.mu.Unlock()
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgRoll}); err != nil {
		t.Fatal(err)
	}
	if d := hc.lastState(t).Match.Decision; d == nil || d.Kind != engine.DecideClaim || d.Roll == 0 {
		t.Fatalf("he has to know what he rolled: %+v", d)
	}
	for who, c := range map[string]*fakeConn{"guest": gc, "watcher": watcher} {
		if d := c.lastState(t).Match.Decision; d == nil || d.Roll != 0 {
			t.Errorf("the %s sees %+v", who, d)
		}
		for _, e := range c.last().Events {
			if e.Value != 0 || len(e.Dice) > 0 {
				t.Errorf("the %s hears %+v", who, e)
			}
		}
	}
}

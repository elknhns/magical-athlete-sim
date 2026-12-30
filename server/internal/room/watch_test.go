package room

import (
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/protocol"
)

func TestWatch(t *testing.T) {
	cfg := testCfg(time.Hour, time.Hour)
	cfg.BotDelay = time.Hour
	m := NewManager(cfg)
	host, _ := m.Create("Alice")
	guest, _ := m.Join(host.Code, "Bob")
	r, _ := m.Get(host.Code)
	hc, gc, wc := &fakeConn{}, &fakeConn{}, &fakeConn{}
	r.Attach(host.Token, hc)
	r.Attach(guest.Token, gc)
	stop, err := r.Watch(wc)
	if err != nil {
		t.Fatal(err)
	}
	if v := wc.lastState(t); v.YouID != "" || len(v.Players) != 2 || v.Watchers != 1 {
		t.Fatalf("a spectator takes no seat: %+v", v)
	}
	if v := hc.lastState(t); v.Watchers != 1 {
		t.Fatalf("players see that someone is watching: %+v", v)
	}

	// Follows the game, but not what was picked in secret.
	ready(t, r, guest)
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	conns := map[string]*fakeConn{host.PlayerID: hc, guest.PlayerID: gc}
	for wc.lastState(t).Phase == protocol.PhaseDraft {
		d := wc.lastState(t).Match.Draft
		if err := r.Handle(d.DrafterID, protocol.ClientMessage{Type: protocol.MsgDraftPick, RacerID: d.Pool[0]}); err != nil {
			t.Fatal(err)
		}
	}
	racer := conns[host.PlayerID].lastState(t).Match.Players[0]
	if err := r.Handle(racer.ID, protocol.ClientMessage{Type: protocol.MsgSecretPick, RacerID: racer.Racers[0]}); err != nil {
		t.Fatal(err)
	}
	if v := conns[racer.ID].lastState(t).Match; v.YourPick != racer.Racers[0] {
		t.Fatalf("the player sees their own pick: %+v", v)
	}
	if v := wc.lastState(t).Match; v.YourPick != "" || len(v.Picked) != 1 || len(v.Runners) != 0 {
		t.Fatalf("a spectator sees only who has picked: %+v", v)
	}

	stop()
	if v := hc.lastState(t); v.Watchers != 0 {
		t.Fatalf("gone again: %+v", v)
	}
}

func TestWatchersAreLimitedAndDontKeepARoomOpen(t *testing.T) {
	m := newTestManager()
	host, _ := m.Create("Alice")
	r, _ := m.Get(host.Code)
	first := &fakeConn{}
	r.Watch(first)
	for range MaxWatchers - 1 {
		if _, err := r.Watch(&fakeConn{}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := r.Watch(&fakeConn{}); err != ErrTooMany {
		t.Fatalf("got %v, want ErrTooMany", err)
	}
	if _, empty := r.idle(); !empty {
		t.Fatal("a room with only spectators is idle")
	}
	r.Attach(host.Token, &fakeConn{})
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgLeave}); err != nil {
		t.Fatal(err)
	}
	if first.last().Type != protocol.MsgClosed || first.closed == "" {
		t.Fatal("spectators hear that the room has closed")
	}
	if _, err := r.Watch(&fakeConn{}); err != ErrRoomClosed {
		t.Fatalf("got %v, want ErrRoomClosed", err)
	}
}

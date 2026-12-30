package room

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/protocol"
)

func TestRoomsSurviveARestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "rooms.json")
	cfg := slowCfg()
	cfg.OfflineTurnTimeout = time.Millisecond // would rush players if the grace didn't apply

	// A match in progress, plus a lobby.
	m1 := NewManager(cfg)
	host, _ := m1.Create("Host")
	guest, _ := m1.Join(host.Code, "Guest")
	r, _ := m1.Get(host.Code)
	hc, gc := &fakeConn{}, &fakeConn{}
	r.Attach(host.Token, hc)
	r.Attach(guest.Token, gc)
	ready(t, r, guest)
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	playUntil(t, r, host.PlayerID, protocol.PhaseRacing)
	move(t, r, host.PlayerID)
	before := hc.lastState(t)

	lobby, _ := m1.Create("Solo")

	if n, err := m1.SaveTo(path); err != nil || n != 2 {
		t.Fatalf("saved %d rooms, err %v", n, err)
	}
	m1.Suspend()
	if hc.closed == "" || gc.closed == "" {
		t.Fatal("connections should be dropped on suspend")
	}
	if got := hc.last().Type; got == protocol.MsgClosed {
		t.Fatal("suspend must not tell clients the room closed")
	}
	// A save after suspending must not wipe the snapshot.
	if n, _ := m1.SaveTo(path); n != 0 {
		t.Fatalf("save after suspend wrote %d rooms", n)
	}

	m2 := NewManager(cfg)
	if n, err := m2.LoadFrom(path); err != nil || n != 2 {
		t.Fatalf("restored %d rooms, err %v", n, err)
	}
	if _, err := m2.Get(lobby.Code); err != nil {
		t.Fatal("lobby room not restored")
	}
	r2, err := m2.Get(host.Code)
	if err != nil {
		t.Fatal(err)
	}
	// Nobody is back yet, but the grace stops the 1 ms offline timer.
	time.Sleep(20 * time.Millisecond)

	hc2 := &fakeConn{}
	if _, _, err := r2.Attach(host.Token, hc2); err != nil {
		t.Fatalf("old token should still work: %v", err)
	}
	after := hc2.lastState(t)
	if after.Phase != before.Phase || after.HostID != before.HostID || len(after.Players) != 2 {
		t.Fatalf("room changed across restart: %+v vs %+v", after, before)
	}
	for i, run := range after.Match.Runners {
		if run.Pos != before.Match.Runners[i].Pos {
			t.Fatalf("runner %s moved during restart", run.RacerID)
		}
	}
	if after.Match.TimeLeftMs < (RestoreGrace - 5*time.Second).Milliseconds() {
		t.Fatalf("restored timer too short: %d ms", after.Match.TimeLeftMs)
	}
	if _, _, err := r2.Attach(guest.Token, &fakeConn{}); err != nil {
		t.Fatal(err)
	}
	move(t, r2, host.PlayerID) // play continues
}

func TestLoadSkipsMissingAndStaleSnapshots(t *testing.T) {
	dir := t.TempDir()
	m := NewManager(slowCfg())
	if n, err := m.LoadFrom(filepath.Join(dir, "none.json")); err != nil || n != 0 {
		t.Fatalf("missing file: %d, %v", n, err)
	}

	cfg := slowCfg()
	cfg.IdleTTL = time.Minute
	old := NewManager(cfg)
	seat, _ := old.Create("Old")
	r, _ := old.Get(seat.Code)
	r.mu.Lock()
	r.lastSeen = time.Now().Add(-time.Hour)
	r.mu.Unlock()
	path := filepath.Join(dir, "rooms.json")
	if _, err := old.SaveTo(path); err != nil {
		t.Fatal(err)
	}
	if n, _ := NewManager(cfg).LoadFrom(path); n != 0 {
		t.Fatalf("stale room restored")
	}
}

func TestOlderSnapshotReturnsToTheLobby(t *testing.T) {
	path := filepath.Join(t.TempDir(), "rooms.json")
	old := `{"version":1,"savedAt":"2026-12-01T00:00:00Z","rooms":[{"code":"ABCD","hostId":"p1","lastSeen":"` + time.Now().Format(time.RFC3339) + `",
		"players":[{"id":"p1","token":"t1","name":"Host"},{"id":"p2","token":"t2","name":"Cog","bot":true}],
		"match":{"config":{"TrackLength":30},"phase":"racing","race":{"number":1,"runners":[],"decision":{"kind":"lure"}}}}]}`
	if err := os.WriteFile(path, []byte(old), 0o600); err != nil {
		t.Fatal(err)
	}
	m := NewManager(slowCfg())
	if n, err := m.LoadFrom(path); err != nil || n != 1 {
		t.Fatalf("restored %d, err %v", n, err)
	}
	r, _ := m.Get("ABCD")
	if phase(r) != protocol.PhaseLobby || r.Summary().PlayerCount != 2 {
		t.Fatalf("phase %s", phase(r))
	}
	if err := r.Handle("p1", protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatalf("the room should be playable: %v", err)
	}
}

// Version 2 drafted from every racer at once. A match past the draft goes on.
func TestVersion2SnapshotKeepsRacesButNotDrafts(t *testing.T) {
	for phase, kept := range map[string]bool{"draft": false, "raceEnd": true} {
		path := filepath.Join(t.TempDir(), "rooms.json")
		old := `{"version":2,"rooms":[{"code":"ABCD","hostId":"p1","lastSeen":"` + time.Now().Format(time.RFC3339) + `",
			"players":[{"id":"p1","token":"t1","name":"Host"}],
			"match":{"phase":"` + phase + `","draft":{"pool":["echo"],"order":["p1"],"pick":0},"race":{"number":1,"runners":[]}}}]}`
		if err := os.WriteFile(path, []byte(old), 0o600); err != nil {
			t.Fatal(err)
		}
		m := NewManager(slowCfg())
		if n, err := m.LoadFrom(path); err != nil || n != 1 {
			t.Fatalf("restored %d, err %v", n, err)
		}
		r, _ := m.Get("ABCD")
		if got := r.match != nil; got != kept {
			t.Errorf("a match in phase %s: kept %v, want %v", phase, got, kept)
		}
	}
}

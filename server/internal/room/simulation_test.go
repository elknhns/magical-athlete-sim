package room

import (
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
	"github.com/mythmarathon/server/internal/stats"
)

var testTeams = [][]string{{"hare", "tortoise", "medusa", "loki"}, {"icarus", "kancil", "fenrir", "ahab"}, {"echo", "hermes", "tuyul", "faust"}}

func simulate(t *testing.T, cfg Config) (*Manager, *Room) {
	t.Helper()
	m := NewManager(cfg)
	code, err := m.Simulate(testTeams, engine.DefaultSettings())
	if err != nil {
		t.Fatal(err)
	}
	r, _ := m.Get(code)
	return m, r
}

func TestSimulationPlaysOutForWhoeverWatches(t *testing.T) {
	path := filepath.Join(t.TempDir(), "matches.jsonl")
	cfg := slowCfg()
	cfg.BotDelay, cfg.RaceEndDelay = time.Millisecond, time.Millisecond
	cfg.Log = stats.Open(path, slog.New(slog.NewTextHandler(io.Discard, nil)))
	m, r := simulate(t, cfg)
	if phase(r) != protocol.PhaseLobby {
		t.Fatal("it waits for somebody to watch")
	}
	if _, err := m.Join(r.code, "Late"); err != ErrStarted {
		t.Fatalf("nobody can take a seat: %v", err)
	}
	c := &fakeConn{}
	if _, err := r.Watch(c); err != nil {
		t.Fatal(err)
	}
	waitForLong(t, "the match to finish", func() bool { return phase(r) == protocol.PhaseMatchEnd })
	v := c.lastState(t)
	if !v.Simulation || v.YouID != "" || v.Match.Draft != nil || len(v.Match.Results) != engine.RacersPerPlayer {
		t.Fatalf("got %+v", v)
	}
	for i, p := range v.Match.Players {
		if !slices.Equal(p.Racers, testTeams[i]) {
			t.Fatalf("team %d has %v", i+1, p.Racers)
		}
	}
	if b, _ := os.ReadFile(path); len(b) > 0 {
		t.Fatalf("a simulation doesn't count as a match: %s", b)
	}
}

func TestSimulationStandsStillWithNobodyWatching(t *testing.T) {
	cfg := slowCfg()
	cfg.BotDelay = time.Hour
	_, r := simulate(t, cfg)
	running := func() bool {
		r.mu.Lock()
		defer r.mu.Unlock()
		return r.timer != nil && r.botTimer != nil
	}
	leave, _ := r.Watch(&fakeConn{})
	leave2, _ := r.Watch(&fakeConn{})
	leave()
	if _, empty := r.idle(); !running() || empty {
		t.Fatal("somebody is still watching")
	}
	leave2()
	if _, empty := r.idle(); running() || !empty {
		t.Fatal("it should stand still")
	}
	r.Watch(&fakeConn{})
	if !running() {
		t.Fatal("it should go on")
	}
}

func TestSimulationNeedsProperTeams(t *testing.T) {
	m := NewManager(slowCfg())
	for name, teams := range map[string][][]string{
		"one team":      testTeams[:1],
		"too few":       {testTeams[0], testTeams[1][:3]},
		"racer twice":   {testTeams[0], testTeams[0]},
		"unknown racer": {testTeams[0], {"icarus", "kancil", "fenrir", "nobody"}},
	} {
		if _, err := m.Simulate(teams, engine.DefaultSettings()); err != engine.ErrTeams {
			t.Errorf("%s: %v", name, err)
		}
	}
	if _, err := m.Simulate(testTeams, engine.Settings{}); err != engine.ErrSettings {
		t.Errorf("no board: %v", err)
	}
	if m.Count() != 0 {
		t.Fatal("no room should be left behind")
	}
}

func TestDealtMatchSkipsTheDraft(t *testing.T) {
	_, r, host, hc := soloRoom(t, slowCfg())
	addBot(t, r, host.PlayerID)
	set := engine.DefaultSettings()
	set.Dealt = true
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgSettings, Settings: &set}); err != nil {
		t.Fatal(err)
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	v := hc.lastState(t)
	if v.Phase != protocol.PhaseSecretPick || v.Match.Draft != nil || len(v.Match.Players[0].Racers) != engine.RacersPerPlayer {
		t.Fatalf("got %+v", v.Match)
	}
}

package room

import (
	"bufio"
	"encoding/json"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
	"github.com/mythmarathon/server/internal/stats"
)

// A whole match leaves a start, a draft, its races and an end in the log, and
// nothing about who the players are.
func TestAMatchIsWrittenDown(t *testing.T) {
	path := filepath.Join(t.TempDir(), "matches.jsonl")
	cfg := slowCfg()
	cfg.Log = stats.Open(path, slog.New(slog.NewTextHandler(io.Discard, nil)))
	m := NewManager(cfg)
	host, _ := m.Create("Secretname")
	visitor := strings.Repeat("a", 32)
	m.Recognise(host, visitor)
	r, _ := m.Get(host.Code)
	r.Attach(host.Token, &fakeConn{})
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgAddBot})
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	// Time runs out on the first pick, and the server draws one.
	r.mu.Lock()
	r.autoActLocked()
	r.mu.Unlock()
	playUntil(t, r, host.PlayerID, protocol.PhaseMatchEnd)

	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	for _, secret := range []string{"Secretname", host.PlayerID, host.Token, `"` + host.Code + `"`} {
		if strings.Contains(string(b), secret) {
			t.Errorf("the log has %q", secret)
		}
	}
	var kinds []stats.Kind
	lines := bufio.NewScanner(strings.NewReader(string(b)))
	for lines.Scan() {
		var e stats.Entry
		if err := json.Unmarshal(lines.Bytes(), &e); err != nil {
			t.Fatal(err)
		}
		if e.Match == "" || e.Match != r.matchID {
			t.Fatalf("match id %q", e.Match)
		}
		kinds = append(kinds, e.Kind)
		switch e.Kind {
		case stats.KindStart:
			if len(e.Seats) != 2 || e.Seats[0].Visitor != visitor || e.Seats[0].Away || !e.Seats[1].Bot {
				t.Errorf("seats %+v", e.Seats)
			}
		case stats.KindDraft:
			checkPicks(t, r.match, e.Picks)
		case stats.KindRace:
			points := 0
			for _, x := range e.Runners {
				points += x.Points
			}
			if len(e.Runners) != 2 || e.Runners[0].Place != 1 || points == 0 {
				t.Errorf("runners %+v", e.Runners)
			}
		}
	}
	if want := []stats.Kind{"start", "draft", "race", "race", "race", "race", "end"}; !slices.Equal(kinds, want) {
		t.Fatalf("wrote %v", kinds)
	}
}

func checkPicks(t *testing.T, m *engine.State, picks []stats.Pick) {
	t.Helper()
	if len(picks) != len(m.Draft.Order) {
		t.Fatalf("%d picks", len(picks))
	}
	taken := map[string]bool{}
	for i, p := range picks {
		if left := 4 - i%4; len(p.From) != left || !slices.Contains(p.From, p.Racer) || taken[p.Racer] {
			t.Errorf("pick %d: %+v", i, p)
		}
		if want := i == 0 || i%4 == 3; p.Auto != want {
			t.Errorf("pick %d: auto is %v", i, p.Auto)
		}
		taken[p.Racer] = true
	}
}

// Matches saved before three racers were replaced go on with the new ones.
func TestOldRacersAreReplacedInSavedMatches(t *testing.T) {
	m, _, err := engine.NewMatch([]string{"a", "b"}, 1, engine.DefaultConfig(), engine.DefaultSettings())
	if err != nil {
		t.Fatal(err)
	}
	m.Draft.Pool[0], m.Draft.Deck[0], m.Draft.Deck[1] = "hanuman", "garuda", "barong"
	got, err := renameRacers(m)
	if err != nil {
		t.Fatal(err)
	}
	if got.Draft.Pool[0] != "mooncow" || got.Draft.Deck[0] != "malin" || got.Draft.Deck[1] != "ondel" {
		t.Fatalf("still %v %v", got.Draft.Pool, got.Draft.Deck)
	}
	if got.Phase != m.Phase || !slices.Equal(got.RNG, m.RNG) {
		t.Fatal("the rest of the match changed")
	}
}

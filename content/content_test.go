package content

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
)

func TestBoardsFollowTheRules(t *testing.T) {
	// Loading already checks every file; these are the shapes in docs/boards.md.
	want := map[string]struct{ length, corners, laurels int }{
		"meadow-run":   {30, 2, 0},
		"serpent-path": {34, 4, 1},
		"crossroads":   {32, 3, 1},
		"sungai":       {36, 6, 3},
	}
	if len(Boards) != len(want) {
		t.Fatalf("%d boards, want %d", len(Boards), len(want))
	}
	for _, b := range Boards {
		corners, laurels := 0, 0
		for i, s := range b.Spaces {
			if b.IsCorner(i + 1) {
				corners++
			}
			if s.Tile != nil && s.Tile.Kind == TileLaurel {
				laurels++
			}
		}
		if w := want[b.ID]; b.Length != w.length || corners != w.corners || laurels != w.laurels {
			t.Errorf("%s: length %d, %d corners, %d laurels", b.ID, b.Length, corners, laurels)
		}
	}
}

func TestBadBoardsAreRefused(t *testing.T) {
	fresh := func() *Board {
		b := *BoardByID("serpent-path")
		b.Spaces = append([]Space(nil), b.Spaces...)
		return &b
	}
	for name, tc := range map[string]struct {
		breakIt func(*Board)
		want    string
	}{
		"gap":           {func(b *Board) { b.Spaces[3].Cell = Cell{9, 9} }, "jumps"},
		"zone":          {func(b *Board) { b.Spaces[8].Zone = ZoneStraight }, "wrong zone"},
		"tile off five": {func(b *Board) { b.Spaces[5].Tile = &Tile{Kind: TileTrip} }, "every fifth"},
		"tile too big":  {func(b *Board) { b.Spaces[9].Tile = &Tile{Kind: TileTailwind, N: 4} }, "bad tile"},
		"deep pitfall":  {func(b *Board) { b.Spaces[9].Tile = &Tile{Kind: TilePitfall, N: 3} }, "deeper"},
		"too wide":      {func(b *Board) { b.Spaces[3].Cell = Cell{12, 0} }, "outside"},
		"length":        {func(b *Board) { b.Length = 30 }, "needs"},
	} {
		b := fresh()
		tc.breakIt(b)
		if err := b.check(b.ID); err == nil || !strings.Contains(err.Error(), tc.want) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

// The website shows notes.json next to the cards.
func TestNotesAreAboutRacers(t *testing.T) {
	b, err := os.ReadFile("notes.json")
	if err != nil {
		t.Fatal(err)
	}
	var notes map[string][]string
	if err := json.Unmarshal(b, &notes); err != nil {
		t.Fatal(err)
	}
	for id := range notes {
		if _, ok := RacerByID(id); !ok {
			t.Errorf("notes for unknown racer %q", id)
		}
	}
}

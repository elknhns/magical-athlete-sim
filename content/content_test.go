package content

import (
	"encoding/json"
	"os"
	"slices"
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
		"beanstalk":    {36, 8, 1},
		"fairy-rings":  {36, 4, 2},
		"night-market": {32, 7, 1},
		"mount-meru":   {33, 14, 2},
	}
	if len(Boards) != len(want) {
		t.Fatalf("%d boards, want %d", len(Boards), len(want))
	}
	for _, b := range Boards {
		corners, laurels := 0, 0
		for i, s := range b.Spaces {
			if b.IsCorner(i+1, false) {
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
	gated := func(spaces []Space) []Space {
		road := slices.Clone(spaces)
		road[0].Check = 2
		return road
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
		"vine down":     {func(b *Board) { b.Spaces[9].Tile = &Tile{Kind: TileVine, To: 5} }, "bad tile"},
		"crooked fall":  {func(b *Board) { b.Spaces[14].Tile = &Tile{Kind: TileBoot} }, "straight down"},
		"crooked vine":  {func(b *Board) { b.Spaces[9].Tile = &Tile{Kind: TileVine, To: 22} }, "straight up"},
		"flat vine":     {func(b *Board) { b.Spaces[4].Tile = &Tile{Kind: TileVine, To: 7} }, "straight up"},
		"lonely ring":   {func(b *Board) { b.Spaces[9].Tile = &Tile{Kind: TileRing, To: 5} }, "bad tile"},
		"laurel twice": {func(b *Board) {
			*b = *BoardByID("beanstalk")
			b.Spaces = slices.Clone(b.Spaces)
			b.Spaces[9].Tile = &Tile{Kind: TileLaurel}
		}, "back past the laurel"},
		"lone light":    {func(b *Board) { b.Spaces[9].Tile = &Tile{Kind: TileLight, N: 2, To: 20} }, "bad tile"},
		"broken fork":   {func(b *Board) { b.Fork = &Fork{From: 9, To: 14, Low: "a", High: "b", Spaces: gated(b.Spaces[9:12])} }, "high road: the track jumps"},
		"nameless fork": {func(b *Board) { b.Fork = &Fork{From: 9, To: 14, Spaces: gated(b.Spaces[8:12])} }, "incomplete"},
		"no gate":       {func(b *Board) { b.Fork = &Fork{From: 9, To: 14, Low: "a", High: "b", Spaces: b.Spaces[8:12]} }, "incomplete"},
		"river check":   {func(b *Board) { b.Spaces[8].Check = 3 }, "bad roll check"},
		"no shortcut":   {func(b *Board) { b.Fork = &Fork{From: 9, To: 13, Low: "a", High: "b", Spaces: gated(b.Spaces[8:12])} }, "shorter"},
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

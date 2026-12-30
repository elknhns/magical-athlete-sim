// Package content is everything that describes the game rather than runs
// it: what is printed on the racers' cards, and the boards. The web app
// imports the same JSON files, so a card can't say something else than the
// rules the server plays by. The rules themselves live in the engine.
package content

import (
	"bytes"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"slices"
)

//go:embed racers.json boards/*.json
var files embed.FS

// Racers is every racer, in card order.
var Racers = mustRacers()

// Boards is every board, in the order the lobby lists them.
var Boards = mustBoards("meadow-run", "serpent-path", "crossroads", "sungai", "beanstalk", "fairy-rings", "night-market", "mount-meru")

// RacerByID looks up a racer.
func RacerByID(id string) (Racer, bool) {
	for _, r := range Racers {
		if r.ID == id {
			return r, true
		}
	}
	return Racer{}, false
}

// BoardByID looks up a board, or returns nil. Boards never change, so
// everyone shares the same one.
func BoardByID(id string) *Board {
	for _, b := range Boards {
		if b.ID == id {
			return b
		}
	}
	return nil
}

func read(name string, v any) {
	b, err := files.ReadFile(name)
	if err == nil {
		d := json.NewDecoder(bytes.NewReader(b))
		d.DisallowUnknownFields()
		err = d.Decode(v)
	}
	if err != nil {
		panic(fmt.Sprintf("content: %s: %v", name, err))
	}
}

func mustRacers() []Racer {
	var racers []Racer
	read("racers.json", &racers)
	seen := map[string]bool{}
	for _, r := range racers {
		if r.ID == "" || r.Name == "" || r.Title == "" || r.Text == "" || r.Emoji == "" || seen[r.ID] {
			panic("content: racers.json: incomplete or repeated racer " + r.ID)
		}
		if r.Pack != PackBase && !slices.Contains(Expansions, r.Pack) {
			panic("content: racers.json: unknown pack for " + r.ID)
		}
		seen[r.ID] = true
	}
	return racers
}

func mustBoards(ids ...string) []*Board {
	if found, _ := fs.Glob(files, "boards/*.json"); len(found) != len(ids) {
		panic("content: a board file isn't listed in Boards")
	}
	var boards []*Board
	for _, id := range ids {
		b := &Board{}
		read("boards/"+id+".json", b)
		if err := b.check(id); err != nil {
			panic(fmt.Sprintf("content: boards/%s.json: %v", id, err))
		}
		boards = append(boards, b)
	}
	return boards
}

// MaxSide is the most cells a board may take each way. A longer side would
// make every space smaller, above all on a phone.
const MaxSide = 12

// check holds a board to the rules in docs/boards.md.
func (b *Board) check(id string) error {
	if b.ID != id || b.Name == "" || b.Art == "" {
		return fmt.Errorf("id, name or art is wrong")
	}
	if len(b.Start) != 2 || len(b.Finish) != 2 {
		return fmt.Errorf("the start and the finish each take two cells")
	}
	if len(b.Spaces) != b.Length-1 {
		return fmt.Errorf("length %d needs %d spaces before the finish, got %d", b.Length, b.Length-1, len(b.Spaces))
	}
	if err := b.checkRoad(b.Spaces, false); err != nil {
		return err
	}
	f := b.Fork
	if f == nil {
		return nil
	}
	if f.Low == "" || f.High == "" || f.From < 2 || len(f.Spaces) < 2 || f.Gate() == 0 || f.To > len(b.Spaces) {
		return fmt.Errorf("the fork is incomplete, or doesn't lie between two spaces")
	}
	if f.Enter() <= f.From {
		return fmt.Errorf("the high road must be the shorter one")
	}
	road := slices.Concat(b.Spaces[:f.From-1], f.Spaces, b.Spaces[f.To-1:])
	if err := b.checkRoad(road, true); err != nil {
		return fmt.Errorf("high road: %w", err)
	}
	// Phaethon turns at every corner, so both roads must leave him the same way up.
	odd := false
	for n := f.From; n < f.To; n++ {
		if b.IsCorner(n, false) != b.IsCorner(n, true) {
			odd = !odd
		}
	}
	if odd {
		return fmt.Errorf("one road has an odd number of corners more than the other")
	}
	return nil
}

// checkRoad checks one way from the start to the finish.
func (b *Board) checkRoad(spaces []Space, high bool) error {
	track := append([]Cell{}, b.Start...)
	for _, s := range spaces {
		track = append(track, s.Cell)
	}
	track = append(track, b.Finish...)
	for _, c := range track {
		if min(c[0], c[1]) < 0 || max(c[0], c[1]) >= MaxSide {
			return fmt.Errorf("cell %v is outside the %d by %d grid", c, MaxSide, MaxSide)
		}
	}
	step := func(i int) Cell { return Cell{track[i+1][0] - track[i][0], track[i+1][1] - track[i][1]} }
	turns := func(i int) bool { return step(i-1) != step(i) } // the track changes direction on cell i
	for i := range len(track) - 1 {
		if d := step(i); d[0]*d[0]+d[1]*d[1] != 1 {
			return fmt.Errorf("the track jumps between %v and %v", track[i], track[i+1])
		}
	}
	if turns(1) || turns(len(track)-2) {
		return fmt.Errorf("the start and the finish must be straight")
	}
	corners := 0
	for i, s := range spaces {
		n := b.Go(0, i+1, high)
		corner := turns(i + len(b.Start))
		if corner {
			corners++
		}
		if corner != (s.Zone == ZoneCorner) || (!corner && s.Zone != ZoneStraight) {
			return fmt.Errorf("space %d has the wrong zone", n)
		}
		if s.Check != 0 && (s.Check < 2 || s.Check > 6 || s.Tile != nil || !high || !b.Splits(n)) {
			return fmt.Errorf("space %d has a bad roll check", n)
		}
		if s.Tile == nil {
			continue
		}
		if n%5 != 0 {
			return fmt.Errorf("space %d has a tile, but only every fifth space may", n)
		}
		if s.Tile.Kind == TilePitfall && s.Tile.N > 2 && !(high && b.Splits(n)) {
			// The Tortoise's fixed 3 would never get past it. It never gets onto
			// the high road, and nobody falls out of that twice.
			return fmt.Errorf("space %d has a pitfall deeper than 2", n)
		}
		if err := b.checkTile(n, high, *s.Tile); err != nil {
			return err
		}
	}
	if corners < 2 {
		return fmt.Errorf("needs at least 2 corners, got %d", corners)
	}
	return nil
}

// below is the first space straight below space n: where a racer lands that
// the giant kicks.
func (b *Board) below(n int, high bool) (to int, ok bool) {
	from := b.At(n, high).Cell
	nearest := MaxSide
	look := func(space int, c Cell) {
		if c[0] == from[0] && c[1] > from[1] && c[1] < nearest {
			to, ok, nearest = space, true, c[1]
		}
	}
	for _, c := range b.Start {
		look(0, c)
	}
	for i, s := range b.Spaces {
		look(i+1, s.Cell)
	}
	return to, ok
}

// checkTile checks that a tile says where it leads, and no more than that.
func (b *Board) checkTile(n int, high bool, t Tile) error {
	good := false
	switch t.Kind {
	case TileTailwind, TilePitfall:
		good = t.N >= 1 && t.N <= 3 && t.To == 0
	case TileLaurel, TileTrip:
		good = t.N == 0 && t.To == 0
	case TileBoot:
		good = t.N == 0
		if to, ok := b.below(n, high); !ok || to != t.To {
			return fmt.Errorf("the boot on space %d doesn't kick racers straight down to the first space below it", n)
		}
	case TileVine:
		good = t.N == 0 && t.To > n && t.To < b.Length
		if good {
			// Beanstalks always grow straight up, as the boot always kicks straight down.
			from, to := b.At(n, high).Cell, b.At(t.To, high).Cell
			if from[0] != to[0] || from[1] <= to[1] {
				return fmt.Errorf("the vine on space %d doesn't grow straight up to space %d", n, t.To)
			}
		}
	case TileRing:
		twin := b.At(t.To, high)
		good = t.N == 0 && twin != nil && twin.Tile != nil && *twin.Tile == Tile{Kind: TileRing, To: n} && t.To != n
	case TileLight:
		twin := b.At(t.To, high)
		good = t.N >= 1 && t.N <= 2 && t.To != n && twin != nil && twin.Tile != nil && *twin.Tile == Tile{Kind: TileLight, N: t.N, To: n, Green: t.Green} && twin.Cell == b.At(n, high).Cell
	}
	if !good {
		return fmt.Errorf("space %d has a bad tile", n)
	}
	if t.Kind == TileBoot {
		// Whoever is sent back past a laurel would pick it up again. Between
		// fairy rings that is the point: a round trip for one more.
		for l := t.To + 1; l < n; l++ {
			if s := b.At(l, high); s.Tile != nil && s.Tile.Kind == TileLaurel {
				return fmt.Errorf("space %d sends racers back past the laurel on %d", n, l)
			}
		}
	}
	return nil
}

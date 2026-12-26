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
)

//go:embed racers.json boards/*.json
var files embed.FS

// Racers is every racer, in card order.
var Racers = mustRacers()

// Boards is every board, in the order the lobby lists them.
var Boards = mustBoards("meadow-run", "serpent-path", "crossroads", "sungai")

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
		if r.Pack != PackBase && r.Pack != PackNusantara {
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
	track := append([]Cell{}, b.Start...)
	for _, s := range b.Spaces {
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
	for i, s := range b.Spaces {
		n := i + 1
		corner := turns(i + len(b.Start))
		if corner {
			corners++
		}
		if corner != (s.Zone == ZoneCorner) || (!corner && s.Zone != ZoneStraight) {
			return fmt.Errorf("space %d has the wrong zone", n)
		}
		if s.Tile == nil {
			continue
		}
		if n%5 != 0 {
			return fmt.Errorf("space %d has a tile, but only every fifth space may", n)
		}
		if s.Tile.Kind == TilePitfall && s.Tile.N > 2 {
			// The Tortoise's fixed 3 would never get past it.
			return fmt.Errorf("space %d has a pitfall deeper than 2", n)
		}
		moves := s.Tile.Kind == TileTailwind || s.Tile.Kind == TilePitfall
		if moves != (s.Tile.N >= 1 && s.Tile.N <= 3) || (!moves && s.Tile.Kind != TileLaurel && s.Tile.Kind != TileTrip) {
			return fmt.Errorf("space %d has a bad tile", n)
		}
	}
	if corners < 2 {
		return fmt.Errorf("needs at least 2 corners, got %d", corners)
	}
	return nil
}

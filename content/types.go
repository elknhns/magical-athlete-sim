package content

// Pack is the set a racer belongs to. A room picks which packs it plays with.
type Pack string

const (
	PackBase      Pack = "base"
	PackNusantara Pack = "nusantara"
)

// Racer is what players read about a racer.
type Racer struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Emoji    string   `json:"emoji"`
	Pack     Pack     `json:"pack"`
	Families []string `json:"families"` // what kind of ability it is, for filtering
	Title    string   `json:"title"`    // the ability's name
	Text     string   `json:"text"`     // what it does, in the racer's own voice
}

// Zone is the shape of the track on a space.
type Zone string

const (
	ZoneStraight Zone = "straight"
	ZoneCorner   Zone = "corner"
)

// TileKind is what a tile does to a racer that ends a move on it.
type TileKind string

const (
	TileTailwind TileKind = "tailwind" // forward N
	TilePitfall  TileKind = "pitfall"  // back N
	TileLaurel   TileKind = "laurel"   // +1 point
	TileTrip     TileKind = "trip"
)

type Tile struct {
	Kind TileKind `json:"kind"`
	N    int      `json:"n,omitempty"`
}

// Cell is a square of the board's grid: column, row.
type Cell [2]int

type Space struct {
	Cell Cell  `json:"cell"`
	Zone Zone  `json:"zone"`
	Tile *Tile `json:"tile,omitempty"`
}

// Board is one track. Spaces[0] is space 1. The start is one long space,
// number 0; the finish is number Length and has a spot for 2nd place, then
// one for 1st at the very end.
type Board struct {
	ID     string  `json:"id"`
	Name   string  `json:"name"`
	Art    string  `json:"art"`
	Length int     `json:"length"`
	Start  []Cell  `json:"start"`
	Spaces []Space `json:"spaces"`
	Finish []Cell  `json:"finish"`
}

// At returns space n, or nil for the start and the finish.
func (b *Board) At(n int) *Space {
	if n < 1 || n > len(b.Spaces) {
		return nil
	}
	return &b.Spaces[n-1]
}

func (b *Board) IsCorner(n int) bool {
	s := b.At(n)
	return s != nil && s.Zone == ZoneCorner
}

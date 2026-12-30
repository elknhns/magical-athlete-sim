package content

// Pack is the set a racer belongs to. A room picks which packs it plays with.
type Pack string

const (
	PackBase      Pack = "base"
	PackNusantara Pack = "nusantara"
	PackTales     Pack = "tales"
	PackNorse     Pack = "norse"
)

// Expansions are the packs a room can switch on.
var Expansions = []Pack{PackNusantara, PackTales, PackNorse}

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
	TileVine     TileKind = "vine"  // up to space To
	TileRing     TileKind = "ring"  // to its twin on space To, which leads back here
	TileBoot     TileKind = "boot"  // straight down, to space To or the start
	TileLight    TileKind = "light" // a traffic light where the track crosses itself, at space To; whoever stands here when it turns red goes N ahead and trips
)

type Tile struct {
	Kind  TileKind `json:"kind"`
	N     int      `json:"n,omitempty"`
	To    int      `json:"to,omitempty"`    // where a vine, a ring or a boot leads, or the crossing's other number
	Green bool     `json:"green,omitempty"` // the light is green when the race starts
}

// Cell is a square of the board's grid: column, row.
type Cell [2]int

type Space struct {
	Cell Cell  `json:"cell"`
	Zone Zone  `json:"zone"`
	Tile *Tile `json:"tile,omitempty"`
	// Check is the roll it takes to get past this space, or 0.
	Check int `json:"check,omitempty"`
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
	Fork   *Fork   `json:"fork,omitempty"`
}

// Fork is a second road next to part of the track: a shorter one with
// roll checks. The first is on its first space, and decides who may take it. The low road is the one in Board.Spaces. The high road's spaces have
// the numbers just before the one where the roads meet, so a number still says
// how far the finish is; the first numbers of the low road don't exist on it.
type Fork struct {
	From   int     `json:"from"` // the first space after the track splits
	To     int     `json:"to"`   // where the roads meet again
	Low    string  `json:"low"`  // the roads' names
	High   string  `json:"high"`
	Spaces []Space `json:"spaces"` // the high road
}

// Enter is the number of the high road's first space.
func (f *Fork) Enter() int { return f.To - len(f.Spaces) }

// Gate is the roll it takes to get onto the high road.
func (f *Fork) Gate() int { return f.Spaces[0].Check }

// Splits reports whether space n lies between the fork and where the roads meet.
func (b *Board) Splits(n int) bool {
	return b.Fork != nil && n >= b.Fork.From && n < b.Fork.To
}

// Go is where a racer on space n gets to by going this many spaces, which may
// be beyond the start or the finish. high says which road it is on or takes.
func (b *Board) Go(n, steps int, high bool) int {
	to := n + steps
	if f := b.Fork; f != nil && high {
		if n < f.From && to >= f.From {
			to += f.Enter() - f.From
		} else if n >= f.Enter() && to < f.Enter() {
			to -= f.Enter() - f.From
		}
	}
	return to
}

// At returns space n, on the high road or not where the track splits, or nil
// if there is no such space.
func (b *Board) At(n int, high bool) *Space {
	if n < 1 || n > len(b.Spaces) {
		return nil
	}
	if high && b.Splits(n) {
		if n < b.Fork.Enter() {
			return nil
		}
		return &b.Fork.Spaces[n-b.Fork.Enter()]
	}
	return &b.Spaces[n-1]
}

func (b *Board) IsCorner(n int, high bool) bool {
	s := b.At(n, high)
	return s != nil && s.Zone == ZoneCorner
}

// Twin is the other number of the crossing on space n, or 0.
func (b *Board) Twin(n int) int {
	if s := b.At(n, false); s != nil && s.Tile != nil && s.Tile.Kind == TileLight {
		return s.Tile.To
	}
	return 0
}

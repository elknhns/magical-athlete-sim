// Package stats keeps a log of the matches played and adds it up: which
// racers are picked, which ones win, and how many people play and come back.
//
// It knows nobody: a person is the random id their browser made up. No names,
// room codes or addresses are written down.
package stats

import (
	"bufio"
	"encoding/json"
	"errors"
	"log/slog"
	"os"
	"path/filepath"
	"regexp"
	"sync"
	"time"

	"github.com/mythmarathon/content"
)

type Kind string

const (
	KindStart Kind = "start" // a match began: Seats, Packs
	KindDraft Kind = "draft" // its draft is over: Picks
	KindRace  Kind = "race"  // a race is over: Race, Board, Runners
	KindEnd   Kind = "end"   // the match is over: Seats
	KindWish  Kind = "wish"  // somebody said whether they want a printed edition: Wants
)

// Entry is one line of the log. Each line can be read on its own; Match ties
// those of one match together.
type Entry struct {
	At      time.Time      `json:"at"`
	Kind    Kind           `json:"kind"`
	Match   string         `json:"match"`
	Packs   []content.Pack `json:"packs,omitempty"`
	Seats   []Seat         `json:"seats,omitempty"`
	Picks   []Pick         `json:"picks,omitempty"`
	Race    int            `json:"race,omitempty"`
	Board   string         `json:"board,omitempty"`
	Runners []Runner       `json:"runners,omitempty"`
	Wants   bool           `json:"wants,omitempty"`
}

// Seat is a player at that moment.
type Seat struct {
	Bot     bool   `json:"bot,omitempty"`
	Away    bool   `json:"away,omitempty"` // not connected: the server plays for them
	Visitor string `json:"visitor,omitempty"`
}

// Pick is one draft pick and what there was to choose from.
type Pick struct {
	Racer string   `json:"racer"`
	From  []string `json:"from"`
	Bot   bool     `json:"bot,omitempty"`
	Auto  bool     `json:"auto,omitempty"` // drawn by the server, not chosen
}

// Runner is how a racer did. The runners are in the order they ended in.
type Runner struct {
	Racer  string `json:"racer"`
	Place  int    `json:"place,omitempty"` // 0 = did not finish
	Points int    `json:"points"`          // everything it scored in the race
	Bot    bool   `json:"bot,omitempty"`
	Away   bool   `json:"away,omitempty"`
}

var visitorID = regexp.MustCompile(`^[0-9a-f]{32}$`)

// Visitor is id if a browser can have made it up, or else "".
func Visitor(id string) string {
	if visitorID.MatchString(id) {
		return id
	}
	return ""
}

// Log appends entries to a file, one line of JSON each. A nil Log keeps nothing.
type Log struct {
	path string
	log  *slog.Logger
	mu   sync.Mutex
}

// Path is where the log is inside dataDir.
func Path(dataDir string) string { return filepath.Join(dataDir, "matches.jsonl") }

func Open(path string, log *slog.Logger) *Log { return &Log{path: path, log: log} }

// Add writes e down. A game goes on without it if that fails.
func (l *Log) Add(e Entry) {
	if l == nil {
		return
	}
	if err := l.add(e); err != nil {
		l.log.Error("writing match log failed", "err", err)
	}
}

func (l *Log) add(e Entry) error {
	if e.At.IsZero() {
		e.At = time.Now()
	}
	e.At = e.At.UTC().Truncate(time.Second)
	b, err := json.Marshal(e)
	if err != nil {
		return err
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	f, err := os.OpenFile(l.path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	_, err = f.Write(append(b, '\n'))
	return errors.Join(err, f.Close())
}

// each calls f with every entry, oldest first. A line that a crash cut short
// is left out.
func (l *Log) each(f func(Entry)) error {
	file, err := os.Open(l.path)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	defer file.Close()
	lines := bufio.NewScanner(file)
	lines.Buffer(nil, 1<<20)
	for lines.Scan() {
		var e Entry
		if json.Unmarshal(lines.Bytes(), &e) == nil {
			f(e)
		}
	}
	return lines.Err()
}

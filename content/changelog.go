package content

import (
	"fmt"
	"slices"
	"time"
)

// ChangeKind says whether something is new in the game or works differently.
type ChangeKind string

const (
	ChangeNew     ChangeKind = "new"
	ChangeChanged ChangeKind = "changed"
)

// Subject is what a change is about.
type Subject string

const (
	SubjectRacer Subject = "racer"
	SubjectBoard Subject = "board"
	SubjectGame  Subject = "game" // a way to play, or something around it
)

// Change is one racer, board or other part of the game that is new or works differently.
type Change struct {
	Kind   ChangeKind `json:"kind"`
	About  Subject    `json:"about"`
	ID     string     `json:"id"`               // the racer's or the board's; any other for the rest
	Name   string     `json:"name,omitempty"`   // what the rest is called
	Before string     `json:"before,omitempty"` // a changed racer's old card text
	After  string     `json:"after,omitempty"`  // and its new one
	Note   string     `json:"note,omitempty"`   // one or two short sentences, but not about a racer
}

// ChangelogEntry is a set of changes that came out together. Browsers
// remember the id of the last one they showed, so never change an id.
type ChangelogEntry struct {
	ID      string   `json:"id"`
	Version string   `json:"version"` // see nextVersions
	Date    string   `json:"date"`    // YYYY-MM-DD
	Title   string   `json:"title"`
	Changes []Change `json:"changes"`
}

// checkChangelog holds changelog.json, newest entry first, to its rules. Like
// notes.json only the website reads it, so the tests check it, not the server.
func checkChangelog(entries []ChangelogEntry) error {
	if len(entries) == 0 {
		return fmt.Errorf("no entries")
	}
	ids := map[string]bool{}
	told := map[string]bool{} // racers whose newest text has been checked
	for i, e := range entries {
		if e.ID == "" || e.Title == "" || len(e.Changes) == 0 {
			return fmt.Errorf("entry %d %q needs an id, a title and changes", i, e.ID)
		}
		if ids[e.ID] {
			return fmt.Errorf("two entries are called %q", e.ID)
		}
		ids[e.ID] = true
		if _, err := time.Parse(time.DateOnly, e.Date); err != nil {
			return fmt.Errorf("%s: bad date %q", e.ID, e.Date)
		}
		if i > 0 && e.Date > entries[i-1].Date {
			return fmt.Errorf("%s: the newest entry must come first", e.ID)
		}
		if _, err := parseVersion(e.Version); err != nil {
			return fmt.Errorf("%s: %w", e.ID, err)
		}
		if i+1 < len(entries) {
			before, err := parseVersion(entries[i+1].Version)
			if err != nil {
				return fmt.Errorf("%s: %w", entries[i+1].ID, err)
			}
			if next := e.nextVersions(before); !slices.Contains(next, e.Version) {
				return fmt.Errorf("%s: version %q must be one of %q", e.ID, e.Version, next)
			}
		}
		for _, c := range e.Changes {
			if err := c.check(); err != nil {
				return fmt.Errorf("%s: %s: %w", e.ID, c.ID, err)
			}
			if c.About != SubjectRacer || c.Kind != ChangeChanged || told[c.ID] {
				continue
			}
			told[c.ID] = true
			if r, _ := RacerByID(c.ID); r.Text != c.After {
				return fmt.Errorf("%s: %s: its card now says something else, so add an entry for that change", e.ID, c.ID)
			}
		}
	}
	return nil
}

// version is the rules' version: big changes, new racers or boards, rebalancing.
type version [3]int

// String leaves out a last 0, as people say it: 1.2, then 1.2.1.
func (v version) String() string {
	if v[2] == 0 {
		return fmt.Sprintf("%d.%d", v[0], v[1])
	}
	return fmt.Sprintf("%d.%d.%d", v[0], v[1], v[2])
}

func parseVersion(s string) (version, error) {
	var v version
	// Too few numbers is fine here: what was read has to give the same text.
	fmt.Sscanf(s, "%d.%d.%d", &v[0], &v[1], &v[2])
	if v[0] < 1 || v[1] < 0 || v[2] < 0 || v.String() != s {
		return v, fmt.Errorf("bad version %q", s)
	}
	return v, nil
}

// nextVersions are the versions an entry may have after the one before it. The
// second number goes up when a racer, board or way to play is new and the third when some
// only changed. The first is for a big change, like one to the basic rules.
func (e ChangelogEntry) nextVersions(before version) []string {
	next := version{before[0], before[1], before[2] + 1}
	if slices.ContainsFunc(e.Changes, func(c Change) bool { return c.Kind == ChangeNew }) {
		next = version{before[0], before[1] + 1}
	}
	return []string{next.String(), version{before[0] + 1}.String()}
}

func (c Change) check() error {
	if c.Kind != ChangeNew && c.Kind != ChangeChanged {
		return fmt.Errorf("unknown kind %q", c.Kind)
	}
	if (c.Name != "") != (c.About == SubjectGame) {
		return fmt.Errorf("only a change to the game itself has a name")
	}
	switch c.About {
	case SubjectGame:
		if c.ID == "" || c.Note == "" || c.Before != "" || c.After != "" {
			return fmt.Errorf("a change to the game needs an id and only a note")
		}
	case SubjectRacer:
		if _, ok := RacerByID(c.ID); !ok {
			return fmt.Errorf("unknown racer")
		}
		changed := c.Kind == ChangeChanged
		if (c.Before != "") != changed || (c.After != "") != changed || c.Before == c.After && changed || c.Note != "" {
			return fmt.Errorf("a changed racer needs two different texts, before and after, and a new one nothing")
		}
	case SubjectBoard:
		if BoardByID(c.ID) == nil {
			return fmt.Errorf("unknown board")
		}
		if c.Note == "" || c.Before != "" || c.After != "" {
			return fmt.Errorf("a board needs only a note")
		}
	default:
		return fmt.Errorf("unknown subject %q", c.About)
	}
	return nil
}

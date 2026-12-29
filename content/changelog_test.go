package content

import (
	"bytes"
	"encoding/json"
	"os"
	"strings"
	"testing"
)

func TestChangelogFollowsTheRules(t *testing.T) {
	b, err := os.ReadFile("changelog.json")
	if err != nil {
		t.Fatal(err)
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	var entries []ChangelogEntry
	if err := d.Decode(&entries); err != nil {
		t.Fatal(err)
	}
	if err := checkChangelog(entries); err != nil {
		t.Error("changelog.json: ", err)
	}
	// Whatever came after the first 38 racers and 4 boards has to be announced.
	told := map[string]bool{}
	for _, e := range entries {
		for _, c := range e.Changes {
			told[c.ID] = told[c.ID] || c.Kind == ChangeNew
		}
	}
	for _, r := range Racers[38:] {
		if !told[r.ID] {
			t.Errorf("changelog.json doesn't say that %s is new", r.ID)
		}
	}
	for _, b := range Boards[4:] {
		if !told[b.ID] {
			t.Errorf("changelog.json doesn't say that %s is new", b.ID)
		}
	}
}

func TestBadChangelogsAreRefused(t *testing.T) {
	kraken, _ := RacerByID("kraken")
	// A good one: the Kraken changed twice, and a racer and a board are new.
	fresh := func() []ChangelogEntry {
		return []ChangelogEntry{
			{ID: "b", Version: "1.1.1", Date: "2026-02-01", Title: "B", Changes: []Change{
				{Kind: ChangeChanged, About: SubjectRacer, ID: "kraken", Before: "Older.", After: kraken.Text},
			}},
			{ID: "a", Version: "1.1", Date: "2026-01-31", Title: "A", Changes: []Change{
				{Kind: ChangeChanged, About: SubjectRacer, ID: "kraken", Before: "Oldest.", After: "Older."},
				{Kind: ChangeNew, About: SubjectRacer, ID: "echo"},
				{Kind: ChangeNew, About: SubjectBoard, ID: "crossroads", Note: "Three corners."},
			}},
		}
	}
	if err := checkChangelog(fresh()); err != nil {
		t.Fatal(err)
	}
	big := fresh()
	big[0].Version = "2.0"
	if err := checkChangelog(big); err != nil {
		t.Error("a big change: ", err)
	}
	for name, tc := range map[string]struct {
		breakIt func([]ChangelogEntry)
		want    string
	}{
		"no title":         {func(e []ChangelogEntry) { e[0].Title = "" }, "needs an id"},
		"no changes":       {func(e []ChangelogEntry) { e[0].Changes = nil }, "needs an id"},
		"same id":          {func(e []ChangelogEntry) { e[1].ID = "b" }, "two entries"},
		"bad date":         {func(e []ChangelogEntry) { e[0].Date = "2026-02-30" }, "bad date"},
		"no version":       {func(e []ChangelogEntry) { e[1].Version = "" }, "bad version"},
		"bad version":      {func(e []ChangelogEntry) { e[1].Version = "1.1.0" }, "bad version"},
		"same version":     {func(e []ChangelogEntry) { e[0].Version = "1.1" }, "must be one of"},
		"skipped version":  {func(e []ChangelogEntry) { e[0].Version = "1.1.2" }, "must be one of"},
		"nothing new":      {func(e []ChangelogEntry) { e[0].Version = "1.2" }, "must be one of"},
		"new racer":        {func(e []ChangelogEntry) { e[0].Changes = e[1].Changes[1:] }, `"1.2" "2.0"`},
		"wrong order":      {func(e []ChangelogEntry) { e[0].Date = "2026-01-30" }, "newest"},
		"unknown racer":    {func(e []ChangelogEntry) { e[1].Changes[1].ID = "nobody" }, "unknown racer"},
		"unknown board":    {func(e []ChangelogEntry) { e[1].Changes[2].ID = "nowhere" }, "unknown board"},
		"unknown kind":     {func(e []ChangelogEntry) { e[1].Changes[1].Kind = "gone" }, "unknown kind"},
		"unknown subject":  {func(e []ChangelogEntry) { e[1].Changes[1].About = "tile" }, "unknown subject"},
		"no text before":   {func(e []ChangelogEntry) { e[0].Changes[0].Before = "" }, "before and after"},
		"nothing changed":  {func(e []ChangelogEntry) { e[0].Changes[0].Before = kraken.Text }, "before and after"},
		"no board note":    {func(e []ChangelogEntry) { e[1].Changes[2].Note = "" }, "only a note"},
		"forgotten change": {func(e []ChangelogEntry) { e[0].Changes[0].After = "Something else." }, "add an entry"},
	} {
		e := fresh()
		tc.breakIt(e)
		if err := checkChangelog(e); err == nil || !strings.Contains(err.Error(), tc.want) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

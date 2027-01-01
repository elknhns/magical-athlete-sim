package stats

import (
	"io"
	"log/slog"
	"math"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

var now = time.Date(2027, 2, 1, 5, 0, 0, 0, time.UTC) // a Monday, noon in Jakarta

func testLog(t *testing.T, entries ...Entry) *Log {
	t.Helper()
	l := Open(filepath.Join(t.TempDir(), "matches.jsonl"), slog.New(slog.NewTextHandler(io.Discard, nil)))
	for _, e := range entries {
		l.Add(e)
	}
	return l
}

func report(t *testing.T, l *Log, days int) Report {
	t.Helper()
	r, err := l.Report(days, now)
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func person(c string) Seat { return Seat{Visitor: strings.Repeat(c, 32)} }

func start(daysAgo int, seats ...Seat) Entry {
	return Entry{At: now.AddDate(0, 0, -daysAgo), Kind: KindStart, Match: "m", Seats: seats}
}

func TestPicksCountOnlyWhereThereWasAChoice(t *testing.T) {
	l := testLog(t, Entry{At: now, Kind: KindDraft, Picks: []Pick{
		{Racer: "kraken", From: []string{"kraken", "loki", "eris", "robin"}},
		{Racer: "loki", From: []string{"loki", "eris", "robin"}, Bot: true},
		{Racer: "eris", From: []string{"eris", "robin"}, Auto: true},
		{Racer: "robin", From: []string{"robin"}},
	}})
	r := report(t, l, 0).Racers
	if got := r["kraken"].People; got.Offered != 1 || got.Picked != 1 || got.FairPicks != 0.25 {
		t.Fatalf("kraken %+v", got)
	}
	if got := r["robin"]; got.People.Offered != 1 || got.People.Picked != 0 || got.Bots.Offered != 1 {
		t.Fatalf("robin %+v", got)
	}
	if got := r["loki"].Bots; got.Picked != 1 || math.Abs(got.FairPicks-1.0/3) > 1e-9 {
		t.Fatalf("loki %+v", got)
	}
}

func TestRacesLeaveOutWhoeverIsAway(t *testing.T) {
	l := testLog(t, Entry{At: now, Kind: KindRace, Race: 1, Runners: []Runner{
		{Racer: "kraken", Place: 1, Points: 4}, {Racer: "loki", Place: 2, Points: 1, Bot: true}, {Racer: "eris", Away: true}, {Racer: "robin", Points: -1},
	}})
	r := report(t, l, 0).Racers
	if got := r["kraken"].People; got.Races != 1 || got.Wins != 1 || got.FairWins != 0.25 || got.Points != 4 {
		t.Fatalf("kraken %+v", got)
	}
	if got := r["robin"].People; got.Races != 1 || got.Wins != 0 || got.Points != -1 {
		t.Fatalf("robin %+v", got)
	}
	if _, ok := r["eris"]; ok {
		t.Fatal("the server played for them, so it says nothing about eris")
	}
}

func TestPlayersWhoComeBack(t *testing.T) {
	l := testLog(t,
		start(20, person("a"), person("b")),
		start(20, person("a")),              // the same day isn't coming back
		start(15, person("b"), person("c")), // b is back in time
		start(5, person("a")),               // a took too long
		start(3, person("d")),               // too new to tell
		start(3, person("d"), Seat{Bot: true}, Seat{}),
	)
	r := report(t, l, 0)
	if r.Players != 4 || r.Newcomers != 3 || r.Returned != 1 {
		t.Fatalf("%d players, %d of %d came back", r.Players, r.Returned, r.Newcomers)
	}
	if r.Matches.Started != 6 || r.Matches.Together != 3 {
		t.Fatalf("matches %+v", r.Matches)
	}
	last := report(t, l, 7)
	if last.Players != 2 || last.Matches.Started != 3 || last.Newcomers != 0 {
		t.Fatalf("last week %+v", last)
	}
	if len(last.Weeks) != weeksShown {
		t.Fatalf("%d weeks", len(last.Weeks))
	}
	if w := last.Weeks[weeksShown-2]; w.From != "2027-01-25" || w.Players != 2 || w.Matches != 3 || w.Together != 1 {
		t.Fatalf("week %+v", w)
	}
}

func TestAMatchIsFinishedOnlyWithSomebodyThere(t *testing.T) {
	end := func(seats ...Seat) Entry { return Entry{At: now, Kind: KindEnd, Seats: seats} }
	l := testLog(t, end(Seat{}, Seat{Away: true}), end(Seat{Away: true}, Seat{Bot: true}))
	if got := report(t, l, 0).Matches.Finished; got != 1 {
		t.Fatalf("%d finished", got)
	}
}

func TestACutOffLineIsLeftOut(t *testing.T) {
	l := testLog(t, start(1, person("a")))
	f, _ := os.OpenFile(l.path, os.O_APPEND|os.O_WRONLY, 0)
	f.WriteString(`{"at":"2027-01-`)
	f.Close()
	if got := report(t, l, 0).Matches.Started; got != 1 {
		t.Fatalf("%d started", got)
	}
	if got := report(t, testLog(t), 0); got.Players != 0 || len(got.Weeks) != weeksShown {
		t.Fatalf("without a file: %+v", got)
	}
}

func TestOnlyIDsThatABrowserMakesUp(t *testing.T) {
	good := strings.Repeat("0f", 16)
	if Visitor(good) != good {
		t.Fatal("a good id was dropped")
	}
	for _, bad := range []string{"", "me@example.com", strings.ToUpper(good), good + "0"} {
		if Visitor(bad) != "" {
			t.Errorf("%q was kept", bad)
		}
	}
}

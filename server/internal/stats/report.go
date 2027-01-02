package stats

import (
	"slices"
	"time"
)

// Report adds the log up.
type Report struct {
	Days    int     `json:"days"` // the last so many days; 0 is all of them
	Matches Matches `json:"matches"`
	// Players is how many different people started a match. Like everything
	// that follows somebody over time, it only knows those who agreed to be counted.
	Players int `json:"players"`
	// Newcomers first played in this period, at least ReturnDays ago.
	// Returned is how many of them played again on a later day within ReturnDays.
	Newcomers int             `json:"newcomers"`
	Returned  int             `json:"returned"`
	Weeks     []Week          `json:"weeks"` // the last few, oldest first, whatever the period
	Racers    map[string]Both `json:"racers"`
	Wishes    Wishes          `json:"wishes"`
}

type Matches struct {
	Started  int `json:"started"`
	Finished int `json:"finished"` // with at least one person still there
	Together int `json:"together"` // of those started, by two people or more
}

// Wishes is what people answered when asked whether they want a printed edition.
type Wishes struct {
	Yes int `json:"yes"`
	No  int `json:"no"`
}

type Week struct {
	From     string `json:"from"` // its Monday, YYYY-MM-DD
	Players  int    `json:"players"`
	Matches  int    `json:"matches"`
	Together int    `json:"together"`
}

// Both keeps people and bots apart: bots all play the same way.
type Both struct {
	People Tally `json:"people"`
	Bots   Tally `json:"bots"`
}

// Tally is how one racer did. Every racer dealt is drafted by somebody in the
// end, so a pick only says something while there was still a choice.
type Tally struct {
	Offered   int     `json:"offered"`   // times somebody could choose it
	Picked    int     `json:"picked"`    // times they did
	FairPicks float64 `json:"fairPicks"` // times they would have at random
	Races     int     `json:"races"`
	Wins      int     `json:"wins"`
	FairWins  float64 `json:"fairWins"` // wins if every racer were equally good
	Points    int     `json:"points"`
}

const (
	ReturnDays = 7
	weeksShown = 12
)

// Days and weeks turn over at midnight in western Indonesia.
var zone = time.FixedZone("WIB", 7*60*60)

func day(t time.Time) time.Time {
	y, m, d := t.In(zone).Date()
	return time.Date(y, m, d, 0, 0, 0, 0, zone)
}

func monday(t time.Time) time.Time {
	d := day(t)
	return d.AddDate(0, 0, -(int(d.Weekday())+6)%7)
}

// Report covers the last days days, or everything if days is 0.
func (l *Log) Report(days int, now time.Time) (Report, error) {
	r := Report{Days: days, Racers: map[string]Both{}}
	var since time.Time
	if days > 0 {
		since = now.AddDate(0, 0, -days)
	}

	type week struct {
		players           map[string]bool
		matches, together int
	}
	weeks := map[time.Time]*week{}
	for i := range weeksShown {
		weeks[monday(now).AddDate(0, 0, -7*i)] = &week{players: map[string]bool{}}
	}
	players := map[string]bool{}
	first := map[string]time.Time{} // the day somebody first played
	back := map[string]bool{}       // who came back in time

	err := l.each(func(e Entry) {
		in := !e.At.Before(since)
		switch e.Kind {
		case KindStart:
			w := weeks[monday(e.At)]
			people := 0
			for _, s := range e.Seats {
				if s.Bot {
					continue
				}
				people++
				if s.Visitor == "" {
					continue
				}
				today := day(e.At)
				if d, ok := first[s.Visitor]; !ok {
					first[s.Visitor] = today
				} else if today.After(d) && !today.After(d.AddDate(0, 0, ReturnDays)) {
					back[s.Visitor] = true
				}
				if in {
					players[s.Visitor] = true
				}
				if w != nil {
					w.players[s.Visitor] = true
				}
			}
			together := 0
			if people >= 2 {
				together = 1
			}
			if in {
				r.Matches.Started++
				r.Matches.Together += together
			}
			if w != nil {
				w.matches++
				w.together += together
			}
		case KindEnd:
			if in && slices.ContainsFunc(e.Seats, func(s Seat) bool { return !s.Bot && !s.Away }) {
				r.Matches.Finished++
			}
		case KindWish:
			if in && e.Wants {
				r.Wishes.Yes++
			} else if in {
				r.Wishes.No++
			}
		case KindDraft:
			if in {
				r.addPicks(e.Picks)
			}
		case KindRace:
			if in {
				r.addRace(e.Runners)
			}
		}
	})
	if err != nil {
		return r, err
	}

	r.Players = len(players)
	for id, d := range first {
		if d.Before(day(since)) || d.AddDate(0, 0, ReturnDays).After(day(now)) {
			continue
		}
		r.Newcomers++
		if back[id] {
			r.Returned++
		}
	}
	for i := weeksShown - 1; i >= 0; i-- {
		from := monday(now).AddDate(0, 0, -7*i)
		w := weeks[from]
		r.Weeks = append(r.Weeks, Week{From: from.Format(time.DateOnly), Players: len(w.players), Matches: w.matches, Together: w.together})
	}
	return r, nil
}

// tally changes a racer's numbers, for people or for bots.
func (r *Report) tally(racer string, bot bool, f func(*Tally)) {
	both := r.Racers[racer]
	if bot {
		f(&both.Bots)
	} else {
		f(&both.People)
	}
	r.Racers[racer] = both
}

func (r *Report) addPicks(picks []Pick) {
	for _, p := range picks {
		if p.Auto || len(p.From) < 2 {
			continue // nobody chose
		}
		for _, id := range p.From {
			r.tally(id, p.Bot, func(t *Tally) {
				t.Offered++
				t.FairPicks += 1 / float64(len(p.From))
				if id == p.Racer {
					t.Picked++
				}
			})
		}
	}
}

func (r *Report) addRace(runners []Runner) {
	for _, x := range runners {
		if x.Away {
			continue // the server played for them, badly
		}
		r.tally(x.Racer, x.Bot, func(t *Tally) {
			t.Races++
			t.FairWins += 1 / float64(len(runners))
			t.Points += x.Points
			if x.Place == 1 {
				t.Wins++
			}
		})
	}
}

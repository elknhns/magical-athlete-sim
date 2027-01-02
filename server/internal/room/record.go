package room

import (
	"slices"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/stats"
)

// recordLocked writes down what the match log wants to know about events that
// just happened. Every change goes through broadcastLocked, which calls it.
func (r *Room) recordLocked(events []engine.Event) {
	if r.cfg.Log == nil || r.teams != nil { // a simulation says nothing about how people play
		return
	}
	for _, e := range events {
		x := stats.Entry{}
		switch e.Type {
		case engine.EvDraftStarted, engine.EvHandedOut:
			r.matchID = randomHex(8)
			x.Kind, x.Packs, x.Seats = stats.KindStart, r.match.Settings.Packs, r.seatsLocked()
		case engine.EvDraftEnded:
			x.Kind, x.Picks = stats.KindDraft, r.picksLocked()
		case engine.EvRaceEnded:
			res := r.match.Results[e.Race-1]
			x.Kind, x.Race, x.Board = stats.KindRace, res.Number, res.Board
			for _, p := range res.Placings {
				s := r.playerLocked(p.PlayerID).seat()
				x.Runners = append(x.Runners, stats.Runner{Racer: p.RacerID, Place: p.Place, Points: p.Points + p.Laurels + p.Coins, Bot: s.Bot, Away: s.Away})
			}
		case engine.EvMatchEnded:
			x.Kind, x.Seats = stats.KindEnd, r.seatsLocked()
		default:
			continue
		}
		// A match from before there was a log has no id: its start is missing.
		if x.Match = r.matchID; x.Match != "" {
			r.cfg.Log.Add(x)
		}
	}
}

func (p *player) seat() stats.Seat {
	return stats.Seat{Bot: p.bot, Away: !p.bot && p.conn == nil, Visitor: p.visitor}
}

func (r *Room) seatsLocked() []stats.Seat {
	var seats []stats.Seat
	for _, p := range r.players {
		seats = append(seats, p.seat())
	}
	return seats
}

// picksLocked goes through the finished draft again, pick by pick.
func (r *Room) picksLocked() []stats.Pick {
	d := r.match.Draft
	drafted := map[string][]string{} // player id: their racers, in the order they were picked
	for _, p := range r.match.Players {
		drafted[p.ID] = p.Racers
	}
	var picks []stats.Pick
	var pool []string
	for i, id := range d.Order {
		if len(pool) == 0 {
			pool = slices.Clone(d.Deals[i/len(d.Deals[0])])
		}
		racer := drafted[id][0]
		drafted[id] = drafted[id][1:]
		picks = append(picks, stats.Pick{Racer: racer, From: slices.Clone(pool), Bot: r.playerLocked(id).bot, Auto: slices.Contains(d.Autos, i)})
		pool = slices.DeleteFunc(pool, func(x string) bool { return x == racer })
	}
	return picks
}

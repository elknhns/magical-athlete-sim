package engine

import (
	"encoding/binary"
	"hash/fnv"
	"math"
	"slices"
)

// Bots that think ahead. For each answer to a prompt a bot plays the rest of
// the race many times over, with everyone following the rules of thumb in
// bot.go, and takes the answer that leaves it the furthest ahead in points. An
// ability that works once a race competes with saving it that way too:
// declining it now leaves it for a later prompt.
//
// It doesn't peek. Every imagined race throws other dice than the real one will.

const (
	// imagined is how many races a bot plays in its head for each answer.
	imagined = 40
	// imaginedMoves ends an imagined race that goes round in circles.
	imaginedMoves = 400
	// sure is by how many standard errors an answer has to be better than the
	// rule of thumb's, or else it may be luck.
	sure = 1.0
)

// BotThink makes one move for playerID as BotAct does, but thinks first about
// what to answer.
func (s *State) BotThink(playerID string) ([]Event, error) {
	d := s.Race.Decision
	if s.Phase != PhaseRacing || d == nil || d.PlayerID != playerID {
		return s.BotAct(playerID)
	}
	a := s.think(d)
	return s.Decide(playerID, a.Use, a.Target, 0)
}

// answersTo lists what a bot may answer to d, or nothing if it shouldn't think
// about it: there is no choice, or it is a bluff. Thinking would give away
// what Munchausen really rolled, and a bot that always lies well is easy to read.
func answersTo(d *Decision) []Answer {
	switch d.Kind {
	case DecideThrow, DecideClaim, DecideDoubt:
		return nil
	}
	if !d.Choose {
		return []Answer{{}, {Use: true}}
	}
	answers := []Answer{{}}
	if d.Kind == DecideWhale { // declining only names the first
		answers = nil
	}
	for _, t := range d.Targets {
		answers = append(answers, Answer{Use: true, Target: t})
	}
	return answers
}

func (s *State) think(d *Decision) Answer {
	use, target := s.botAnswer(d)
	if !use || !d.Choose {
		target = ""
	}
	usual := Answer{Use: use, Target: target}
	best, bestGain := usual, 0.0
	answers := answersTo(d)
	if len(answers) == 0 {
		return usual
	}
	base := s.imagine(d.PlayerID, usual)
	for _, a := range answers {
		if a == usual {
			continue
		}
		// The same dice for both, so only what the answer changes counts.
		gain, spread := compare(s.imagine(d.PlayerID, a), base)
		if gain > bestGain && gain > sure*spread {
			best, bestGain = a, gain
		}
	}
	return best
}

// compare gives how much better a is than b on average, and the standard error of that.
func compare(a, b []float64) (gain, spread float64) {
	n := float64(len(a))
	for i := range a {
		gain += (a[i] - b[i]) / n
	}
	for i := range a {
		d := a[i] - b[i] - gain
		spread += d * d
	}
	return gain, math.Sqrt(spread / (n - 1) / n)
}

// imagine plays the race on from answer a, and returns how many more points
// than the others playerID got out of each.
func (s *State) imagine(playerID string, a Answer) []float64 {
	leads := make([]float64, imagined)
	for i := range leads {
		c := s.copy()
		a.Throw = s.otherDice(i)
		c.answer(a, false)
		for range imaginedMoves {
			if c.Phase != PhaseRacing {
				break
			}
			if _, err := c.BotAct(c.WaitingOn()[0]); err != nil {
				break
			}
		}
		for k, p := range c.Players {
			points := float64(p.Score - s.Players[k].Score)
			if p.ID == playerID {
				leads[i] += points
			} else {
				leads[i] -= points / float64(len(c.Players)-1)
			}
		}
	}
	return leads
}

// otherDice is a throw that no real answer of a bot's is made with (those are
// 0), so what follows it says nothing about the dice to come.
func (s *State) otherDice(i int) int {
	h := fnv.New64a()
	h.Write(s.RNG)
	h.Write(binary.LittleEndian.AppendUint32([]byte("imagined"), uint32(i)))
	return int(h.Sum64()>>2) | 1
}

// copy is s to play on with, without changing s. Only what a race changes in
// place is copied.
func (s *State) copy() *State {
	c := *s
	c.Players = slices.Clone(s.Players)
	c.Results = slices.Clone(s.Results)
	c.Race = s.Race.clone()
	if s.Pending != nil {
		p := *s.Pending
		p.Race, p.Answers = p.Race.clone(), slices.Clone(p.Answers)
		c.Pending = &p
	}
	return &c
}

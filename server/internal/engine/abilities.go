package engine

import (
	"slices"
	"sort"
)

// The racers' abilities, grouped by when they happen. What the players read
// is in content/racers.json; docs/roster-v2.md has the finer rulings.

// ---- At the start of a turn ----

// startBonus is what the active racer's position earns it for this turn.
func (s *State) startBonus(a *Runner) (bonus int, double bool) {
	switch {
	case s.has(a, "tortoise") && !slices.ContainsFunc(s.others(a), func(r *Runner) bool { return r.Pos < a.Pos }):
		return 2, false
	case s.has(a, "gatotkaca") && s.soleLast(a):
		return 1, false
	case s.has(a, "piper"):
		return len(s.within(a, -3, -1)), false
	case s.has(a, "butoijo"):
		return len(s.within(a, 1, 3)), false
	case s.has(a, "garuda"):
		return 0, len(s.within(a, -2, 2)) == 0
	}
	return 0, false
}

func (s *State) startAbilities(a *Runner) {
	switch {
	case s.has(a, "medusa"):
		targets := keep(s.within(a, 1, 2), func(r *Runner) bool { return !r.Tripped && s.canTrip(a, r) })
		if t := s.choose(a, DecideStone, targets); t != nil {
			s.emit(ability(a, t, 0))
			s.trip(t, a)
		}
	case s.has(a, "cassandra"):
		if t := s.choose(a, DecideCurse, s.touchable(a, s.others(a))); t != nil {
			t.Cursed = true
			s.emit(ability(a, t, 0))
		}
	case s.has(a, "pandora"):
		if t := s.choose(a, DecideBox, s.touchable(a, s.others(a))); t != nil {
			s.openBox(a, t)
		}
	case s.has(a, "kidul"):
		if tide := s.within(a, -a.Pos, -1); slices.ContainsFunc(tide, func(r *Runner) bool { return r.Pos > 0 }) {
			s.emit(ability(a, nil, 0))
			for _, r := range tide {
				if r.Pos > 0 && r.Pos < a.Pos {
					s.shift(r, -1, a)
				}
			}
		}
	}
}

// openBox: Pandora makes t roll, and t's player throws. The roll moves nobody, so only Baba Yaga
// cares about it.
func (s *State) openBox(a, t *Runner) {
	s.emit(ability(a, t, 0))
	thrown := s.ask(prompt(t, DecideThrow, Decision{})).Use
	e := event(EvRolled, t)
	e.Value = s.rollDie()
	e.Dice, e.Ability, e.Auto = []int{e.Value}, a.RacerID, !thrown
	s.emit(e)
	switch e.Value {
	case 1:
		s.trip(t, a)
	case 6:
		s.shift(a, 2, a)
		s.hut(t)
	}
}

// discord is where Eris would send everyone, herself included: the order
// flipped. Racers that can't be touched, or would be moved back though they
// can't be, are left out.
func (s *State) discord(a *Runner) []Move {
	in := s.touchable(a, append(s.others(a), a))
	in = keep(in, func(r *Runner) bool { return !s.has(r, "hermes") })
	sort.SliceStable(in, func(i, j int) bool { return in[i].Pos > in[j].Pos })
	for {
		back := slices.IndexFunc(in, func(r *Runner) bool {
			return s.has(r, "gatotkaca") && in[len(in)-1-slices.Index(in, r)].Pos < r.Pos
		})
		if back < 0 {
			break
		}
		in = slices.Delete(in, back, back+1)
	}
	var moves []Move
	for i, r := range in {
		if to := in[len(in)-1-i].Pos; to != r.Pos {
			moves = append(moves, Move{RacerID: r.RacerID, From: r.Pos, To: to})
		}
	}
	return moves
}

// swap moves several racers at once. It sets off nothing by itself.
func (s *State) swap(by *Runner, moves []Move) {
	for _, m := range moves {
		s.runner(m.RacerID).Pos = m.To
	}
	e := event(EvSwapped, by)
	e.Ability, e.Moves = by.RacerID, moves
	s.emit(e)
	for _, m := range moves {
		s.turnSun(s.runner(m.RacerID))
	}
}

// replaceRoll offers a the power it has instead of a normal roll. It
// reports whether that made the turn's move; if a declines, it rolls.
func (s *State) replaceRoll(a *Runner) bool {
	dice := 1
	switch {
	case s.has(a, "icarus"):
		if s.ask(prompt(a, DecideDice, Decision{})).Use {
			dice = 2
		}
	case s.has(a, "hanuman") && !a.UsedOnce:
		l := s.leader(a)
		if l == nil || l.Pos <= a.Pos {
			return false
		}
		if s.ask(prompt(a, DecideLeap, Decision{Targets: []string{l.RacerID}, To: l.Pos})).Use {
			a.UsedOnce = true
			s.emit(ability(a, l, 0))
			s.finishMove(a, l.Pos, how{by: a, leap: true}, true)
			return true
		}
	case s.has(a, "eris") && !a.UsedOnce:
		moves := s.discord(a)
		if len(moves) == 0 {
			return false
		}
		var d Decision
		for _, m := range moves {
			if m.RacerID == a.RacerID {
				d.To = m.To
			} else {
				d.Targets = append(d.Targets, m.RacerID)
			}
		}
		if s.ask(prompt(a, DecideDiscord, d)).Use {
			a.UsedOnce = true
			s.emit(ability(a, nil, 0))
			s.swap(a, moves)
			var blown []*Runner
			for _, r := range append([]*Runner{a}, s.others(a)...) {
				i := slices.IndexFunc(moves, func(m Move) bool { return m.RacerID == r.RacerID })
				if i >= 0 && s.tile(r, moves[i].From) {
					blown = append(blown, r)
				}
			}
			for _, r := range blown {
				s.land(r)
			}
			return true
		}
	case s.has(a, "kancil"):
		targets := s.within(a, 1, 5)
		if len(targets) == 0 {
			return false
		}
		if t := s.choose(a, DecideJump, targets); t != nil {
			s.emit(ability(a, t, 0))
			s.finishMove(a, t.Pos, how{by: a, leap: true}, false)
			return true
		}
	case s.has(a, "arjuna") && !a.Resting:
		targets := keep(s.within(a, 1, 5), func(r *Runner) bool { return !r.Tripped && s.canTrip(a, r) })
		if len(targets) == 0 {
			return false
		}
		if s.ask(prompt(a, DecideVolley, Decision{Targets: idsOf(targets)})).Use {
			a.Resting = true
			s.emit(ability(a, nil, len(targets)))
			for _, r := range targets {
				s.trip(r, a)
			}
			s.walk(a, 2)
			return true
		}
	default:
		return false
	}
	s.rollAndMove(dice)
	return true
}

// ---- When someone else rolls ----

// earshot is how far away Echo hears another racer.
const earshot = 3

// repeat: a has rolled this die and made its move. If that ended close enough
// for Echo to hear, she may move as far, instead of rolling on her own turn.
func (s *State) repeat(a *Runner, die int) {
	e := s.owner("echo", a)
	if e == nil || e.Echoed || e.Tripped || s.raceOver() || a.Pos < e.Pos-earshot || a.Pos > e.Pos+earshot {
		return
	}
	to, _ := s.reach(e, die)
	if s.ask(prompt(e, DecideEcho, Decision{Roll: die, Targets: []string{a.RacerID}, To: to})).Use {
		e.Echoed = true
		s.emit(ability(e, a, die))
		s.walk(e, die)
	}
}

// hut: Baba Yaga moves 2 when another racer rolls a 6, unless she is tripped.
func (s *State) hut(roller *Runner) {
	if b := s.owner("babayaga", roller); b != nil && !b.Tripped && !s.raceOver() {
		s.emit(ability(b, roller, 0))
		s.shift(b, 2, b)
	}
}

// ---- When someone passes ----

// pass: x's own move took it past these racers, wherever a tile then put it.
func (s *State) pass(x *Runner, passed []*Runner) {
	if s.raceOver() {
		return
	}
	for _, r := range passed {
		switch {
		case s.has(r, "kabayan"):
			r.Tokens += 2
			s.emit(ability(r, x, r.Tokens))
		case s.has(r, "kuntilanak") && x.Pos > r.Pos && x.Pos <= r.Pos+2:
			s.spring(x, r)
		}
	}
	switch {
	case s.has(x, "robin") && len(passed) > 0:
		rich := s.leader(x)
		s.emit(ability(x, rich, 0))
		s.shift(rich, -1, x)
		s.push(x, 1, x)
	case s.has(x, "charon") && len(passed) == 1:
		if r := passed[0]; s.canStop(x, r) {
			s.emit(ability(x, r, 0))
			r.Out = true
			if r.RacerID == "cassandra" {
				s.liftCurse()
			}
			e := event(EvFerried, r)
			e.Ability = x.RacerID
			s.emit(e)
		}
	}
}

// ---- When someone lands ----

// land sets off the landing abilities for x, which just ended a move and has
// had the tile there. They don't work on the start space, where everyone
// stands together. One that moves x sets off the tile x comes to.
func (s *State) land(x *Runner) {
	dragged, woke := false, false
	for again := true; again; {
		again = false
		for _, o := range s.others(x) {
			if !x.racing() || s.raceOver() {
				return
			}
			same := x.Pos == o.Pos && x.Pos > 0
			switch {
			case s.has(o, "horseman") && same:
				s.spring(x, o)
			case s.has(o, "achilles") && same:
				s.spring(o, o)
			case s.has(o, "kraken") && x.Pos > o.Pos && x.Pos <= o.Pos+3 && !dragged:
				dragged = true
				if s.canPushBack(o, x) {
					s.emit(ability(o, x, 0))
					s.push(x, o.Pos-x.Pos, o)
					again = true
				}
			case s.has(o, "kumbakarna") && same && !woke && !s.sheltered(x):
				woke = true
				s.emit(ability(o, x, 0))
				s.place(x, x.Pos+1, how{by: o})
				s.trip(x, o)
				s.tile(x, o.Pos)
				again = true
			}
			if again {
				break
			}
		}
	}
	if s.has(x, "horseman") && x.Pos > 0 {
		for _, o := range s.within(x, 0, 0) {
			s.spring(o, x)
		}
	}
	if s.has(x, "kumbakarna") && x.Pos > 0 {
		s.flop(x)
	}
}

// flop: Kumbakarna lies down on an occupied space. Whoever was there ends
// up just ahead of him and trips, as when they land on him (see land).
func (s *State) flop(k *Runner) {
	under := s.touchable(k, s.within(k, 0, 0))
	if len(under) == 0 {
		return
	}
	s.emit(ability(k, nil, len(under)))
	for _, r := range under {
		if r.Pos == k.Pos {
			s.shift(r, 1, k)
			s.trip(r, k)
		}
	}
}

// afterMove: what x does once its own move is over.
func (s *State) afterMove(x *Runner) {
	if s.raceOver() {
		return
	}
	switch {
	case s.has(x, "cyclops"):
		victims := s.within(x, 0, 0)
		if len(victims) > 0 {
			s.emit(ability(x, nil, len(victims)))
		}
		for _, r := range victims {
			if r.Pos == x.Pos {
				s.shift(r, -2, x)
			}
		}
	case s.has(x, "loki"):
		targets := keep(s.touchable(x, s.within(x, 1, 1)), func(r *Runner) bool {
			return !s.has(r, "hermes") && !s.has(r, "gatotkaca") // it would move them back
		})
		if t := s.choose(x, DecideSwap, targets); t != nil {
			mine, theirs := x.Pos, t.Pos
			s.emit(ability(x, t, 0))
			s.swap(x, []Move{{RacerID: x.RacerID, From: mine, To: theirs}, {RacerID: t.RacerID, From: theirs, To: mine}})
			s.tile(x, mine)
			s.tile(t, theirs)
			s.land(x)
			s.land(t)
		}
	}
}

// falseDawn: Roro Jonggrang may stop r just before the finish.
func (s *State) falseDawn(r *Runner) bool {
	j := s.owner("jonggrang", r)
	if j == nil || j.UsedOnce || s.sheltered(r) || s.has(r, "hermes") {
		return false
	}
	if !s.ask(prompt(j, DecideDawn, Decision{Targets: []string{r.RacerID}, To: s.Board().Length - 1})).Use {
		return false
	}
	j.UsedOnce = true
	s.emit(ability(j, r, 0))
	return true
}

func (s *State) liftCurse() {
	for i := range s.Race.Runners {
		s.Race.Runners[i].Cursed = false
	}
}

// ---- Protection ----

// sheltered: x stands with the Barong, so nobody else's ability touches it.
func (s *State) sheltered(x *Runner) bool { return s.shelteredAt(x.Pos, x) }

// shelteredAt: x would be sheltered on space pos.
func (s *State) shelteredAt(pos int, x *Runner) bool {
	if s.has(x, "barong") {
		return true
	}
	b := s.owner("barong", x)
	return b != nil && b.Pos == pos
}

// touchable leaves out the racers that by's ability can't touch.
func (s *State) touchable(by *Runner, rs []*Runner) []*Runner {
	return keep(rs, func(r *Runner) bool { return r == by || !s.sheltered(r) })
}

func (s *State) canTrip(by, r *Runner) bool {
	return r == by || !s.sheltered(r) && !s.has(r, "hermes")
}

// canStop: by may keep r from moving, or take it out of the race.
func (s *State) canStop(by, r *Runner) bool { return s.guard(by, r, s.has(r, "hermes")) }

// canPushBack: by may move r backwards.
func (s *State) canPushBack(by, r *Runner) bool {
	return s.guard(by, r, s.has(r, "hermes") || s.has(r, "gatotkaca"))
}

// guard reports whether by's ability works on r, and shows who blocked it.
func (s *State) guard(by, r *Runner, immune bool) bool {
	protector := r
	if s.sheltered(r) {
		if !s.has(r, "barong") {
			protector = s.owner("barong", r)
		}
	} else if !immune {
		return true
	}
	e := event(EvBlocked, protector)
	e.Target, e.Ability = r.RacerID, by.RacerID
	s.emit(e)
	return false
}

// trip makes r skip its next turn because of by, whose ability has shown.
func (s *State) trip(r, by *Runner) {
	if s.trippable(r, by) {
		s.fall(r, by)
	}
}

// spring is trip for an ability that hasn't shown yet: tripping r is all it does.
func (s *State) spring(r, by *Runner) {
	if s.trippable(r, by) {
		s.emit(ability(by, r, 0))
		s.fall(r, by)
	}
}

func (s *State) trippable(r, by *Runner) bool {
	return r.racing() && !r.Tripped && !s.raceOver() && (r == by || s.guard(by, r, s.has(r, "hermes")))
}

func (s *State) fall(r, by *Runner) {
	r.Tripped = true
	e := event(EvTripped, r)
	e.Ability = by.RacerID
	s.emit(e)
}

// choose asks a to pick one of these racers, or none.
func (s *State) choose(a *Runner, kind DecisionKind, targets []*Runner) *Runner {
	if len(targets) == 0 {
		return nil
	}
	ans := s.ask(prompt(a, kind, Decision{Targets: idsOf(targets), Choose: true}))
	if !ans.Use {
		return nil
	}
	return s.runner(ans.Target)
}

func keep(rs []*Runner, ok func(*Runner) bool) []*Runner {
	var out []*Runner
	for _, r := range rs {
		if ok(r) {
			out = append(out, r)
		}
	}
	return out
}

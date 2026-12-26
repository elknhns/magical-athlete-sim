package engine

import (
	"slices"

	"github.com/mythmarathon/content"
)

// A turn, in order:
//
//  1. Start (startTurn): a tripped racer loses its turn, and so may the
//     Hare. Until then it doesn't move itself on others' turns either. Then
//     what happens "at the start of my turn", and the powers that replace
//     the roll. A racer that trips here loses this turn's roll instead of
//     its next turn.
//  2. Roll (rollAndMove): the racer rolls and may change the roll. The
//     others react to the final number. Then it moves.
//  3. Move (finishMove): pass abilities, landing abilities, "after I move"
//     abilities, and last the tile on the space where the racer rests.
//
// Only a racer's own move counts as passing. A move caused by an ability or
// a tile sets off landing abilities, and an ability's move sets off a tile,
// but a tile's move never sets off another tile, and each landing ability
// works once per move, so a chain always ends. When several abilities
// apply, their owners go in turn order from the active racer.

// Roll takes the active player's turn, once no prompt is open. throw is how
// they threw the die (see stir), or 0.
func (s *State) Roll(playerID string, throw int) ([]Event, error) {
	a := s.Active()
	if a == nil {
		return nil, ErrWrongPhase
	}
	if s.Race.Decision != nil {
		return nil, ErrDecide
	}
	if a.PlayerID != playerID {
		return nil, ErrNotYourTurn
	}
	s.stir(throw)
	return s.play(s.newStep(StepRoll)), nil
}

// Decide answers the open prompt. use=false declines; target is the racer
// picked, for prompts that need one, and throw is as in Roll, for answers
// that lead to a roll.
func (s *State) Decide(playerID string, use bool, target string, throw int) ([]Event, error) {
	d := s.Race.Decision
	if s.Phase != PhaseRacing || d == nil {
		return nil, ErrNoDecision
	}
	if d.PlayerID != playerID {
		return nil, ErrNotYourTurn
	}
	use = use || d.Kind == DecideThrow
	if !use || !d.Choose {
		target = ""
	} else if !slices.Contains(d.Targets, target) {
		return nil, ErrBadTarget
	}
	return s.answer(Answer{Use: use, Target: target, Throw: throw}, false), nil
}

// AutoAct plays for whoever's time ran out: it declines the open prompt,
// or rolls for the active player and declines what comes up on the way.
func (s *State) AutoAct() ([]Event, error) {
	if s.Phase != PhaseRacing {
		return nil, ErrWrongPhase
	}
	if d := s.Race.Decision; d != nil && d.Kind == DecideThrow {
		return s.answer(Answer{}, d.PlayerID == s.Active().PlayerID), nil
	} else if d != nil {
		ev := []Event{{Type: EvDeclined, PlayerID: d.PlayerID, RacerID: d.RacerID, Auto: true}}
		return append(ev, s.answer(Answer{}, d.PlayerID == s.Active().PlayerID)...), nil
	}
	p := s.newStep(StepRoll)
	p.Auto = true
	return s.play(p), nil
}

// startTurn opens the active racer's turn. Lost turns are skipped here.
func (s *State) startTurn() {
	for range 4 * len(s.Race.Runners) {
		a := s.Active()
		if a.RacerID == "cassandra" {
			s.liftCurse()
		}
		// Echo spent this turn when she repeated a roll, so a trip since then
		// costs her the next one.
		spent := s.has(a, "echo") && a.Echoed
		if a.Tripped && !spent {
			a.Tripped = false
			s.emit(event(EvSkipped, a))
		} else if spent || s.has(a, "hare") && s.soleFirst(a) {
			e := event(EvSkipped, a)
			e.Ability = a.RacerID
			s.emit(e)
		} else {
			break
		}
		s.passTurn()
	}
	a := s.Active()
	s.Race.Bonus, s.Race.Double = s.startBonus(a)
	s.startAbilities(a)
	// Pandora's box may have tripped her or taken her over the finish.
	down := a.Tripped && a.racing() && !s.raceOver()
	if down {
		a.Tripped = false
		s.emit(event(EvSkipped, a))
	}
	if down || !a.racing() || s.raceOver() || s.replaceRoll(a) {
		s.endTurn()
	}
}

// endTurn ends the race, or starts the next racer's turn as a new step.
func (s *State) endTurn() {
	if s.raceOver() {
		s.endRace()
		return
	}
	s.passTurn()
	s.step = s.newStep(StepStart)
	s.startTurn()
}

func (s *State) passTurn() {
	s.Active().Echoed = false // Echo's round ends with her own turn
	n := len(s.Race.Runners)
	for k := 1; k <= n; k++ {
		i := (s.Race.Active + k) % n
		if s.Race.Runners[i].racing() {
			s.Race.Active = i
			return
		}
	}
}

// rollAndMove is the active racer's own move, with this many dice.
func (s *State) rollAndMove(dice int) {
	a := s.Active()
	a.Resting = false
	if s.has(a, "tortoise") {
		steps := 3 + s.Race.Bonus
		s.emit(ability(a, nil, steps))
		s.walk(a, steps)
		return
	}
	if s.has(a, "echo") {
		// With no new roll to repeat she has to roll after all, or she
		// could be stuck in front of a pitfall for good. Nobody reacts.
		steps := s.Race.LastRoll
		if steps == 0 || s.Race.Repeated {
			steps = total(s.rollFor(a, 1))
		} else {
			steps = faded(steps)
			s.emit(ability(a, nil, steps))
		}
		s.Race.Repeated = true
		s.walk(a, steps)
		return
	}

	rolled := s.rollFor(a, dice)
	if s.has(a, "leprechaun") && s.ask(prompt(a, DecideReroll, Decision{Roll: total(rolled)})).Use {
		s.emit(ability(a, nil, total(rolled)))
		rolled = s.rollFor(a, dice)
	}
	v := total(rolled)
	first, last := s.remembered(a, rolled)
	prev := s.Race.LastRoll
	s.Race.LastRoll, s.Race.Repeated = last, false
	s.othersReact(a, v, last)
	if s.raceOver() {
		return
	}

	asleep := s.owner("morpheus", a)
	if !slices.Contains(rolled, 1) || asleep != nil && !s.canTrip(asleep, a) {
		asleep = nil
	}
	if x := s.owner("sphinx", a); x != nil && prev == first && s.canStop(x, a) {
		s.emit(ability(x, a, first))
	} else if asleep != nil {
		if !s.has(a, "atalanta") {
			s.walk(a, 1)
		}
	} else {
		s.moveByRoll(a, v, dice)
	}
	if asleep != nil {
		s.spring(a, asleep)
	}
}

// total is what the dice add up to.
func total(dice []int) (sum int) {
	for _, v := range dice {
		sum += v
	}
	return sum
}

// remembered picks the one die of a's roll that the Sphinx compares with the
// roll before, and the one that stays on the table as the last roll. Sun
// Wukong throws his dice in turn, so those are his first and his last. Two
// dice thrown at once count as the higher of the two.
func (s *State) remembered(a *Runner, rolled []int) (first, last int) {
	if s.has(a, "wukong") {
		return rolled[0], rolled[len(rolled)-1]
	}
	v := slices.Max(rolled)
	return v, v
}

// rollFor rolls for a's move and returns each die. Sun Wukong throws another
// die after every 6, one at a time.
func (s *State) rollFor(a *Runner, dice int) (rolled []int) {
	throw := func(n int) {
		for range n {
			rolled = append(rolled, s.rollDie())
		}
		e := event(EvRolled, a)
		e.Value, e.Dice, e.Auto = total(rolled), slices.Clone(rolled), s.step.Auto
		s.emit(e)
	}
	throw(dice)
	for s.has(a, "wukong") && rolled[len(rolled)-1] == 6 {
		s.emit(ability(a, nil, 0))
		s.ask(prompt(a, DecideThrow, Decision{Roll: total(rolled)}))
		throw(1)
	}
	return rolled
}

// moveByRoll moves a for a roll of v that nothing interfered with.
func (s *State) moveByRoll(a *Runner, v, dice int) {
	steps := v
	switch {
	case s.has(a, "icarus") && dice == 2 && v >= 10:
		s.emit(ability(a, nil, v))
		s.shift(a, -4, a)
		return
	case s.has(a, "dracula") && v <= 2:
		if near := s.nearestAhead(a); near != nil && s.ask(prompt(a, DecideBat, Decision{Roll: v, Targets: []string{near.RacerID}, To: near.Pos})).Use {
			s.emit(ability(a, near, 0))
			s.finishMove(a, near.Pos, how{by: a, leap: true}, false)
			return
		}
	case s.has(a, "hare"):
		steps += 2
	case s.has(a, "achilles"):
		steps++
	case s.has(a, "atalanta"):
		if v == 1 {
			s.emit(ability(a, nil, 0))
			return
		}
		steps++
	case s.has(a, "phaethon"):
		if a.Falling {
			steps = max(1, steps-1)
		} else {
			steps += 2
		}
	case s.has(a, "kabayan"):
		steps = min(steps, 3) + a.Tokens
		a.Tokens = 0
	}
	if s.Race.Double {
		steps *= 2
	}
	steps += s.Race.Bonus
	if steps != v {
		s.emit(ability(a, nil, steps))
	}
	s.walk(a, steps)
}

// reach is where x gets to by walking this many spaces, and who slows it.
func (s *State) reach(x *Runner, steps int) (to int, slowedBy *Runner) {
	if naga := s.owner("naga", x); naga != nil && steps > 1 && !s.sheltered(x) && s.corners(x.Pos, x.Pos+steps) > 0 {
		steps--
		slowedBy = naga
	}
	return min(x.Pos+steps, s.Board().Length), slowedBy
}

// corners counts the corners a walk enters.
func (s *State) corners(from, to int) (n int) {
	for p := from + 1; p <= to; p++ {
		if s.Board().IsCorner(p) {
			n++
		}
	}
	return n
}

// walk is x's own move along the track.
func (s *State) walk(x *Runner, steps int) {
	to, slowedBy := s.reach(x, steps)
	if slowedBy != nil {
		s.emit(ability(slowedBy, x, 0))
	}
	s.finishMove(x, to, how{}, true)
}

// finishMove makes x's own move to a space and everything that follows.
func (s *State) finishMove(x *Runner, to int, h how, passes bool) {
	from := x.Pos
	ahead := s.others(x)
	woke, moved := s.place(x, to, h)
	if !moved {
		return
	}
	if passes {
		var passed []*Runner
		for _, r := range ahead {
			if from < r.Pos && r.Pos < x.Pos && r != woke {
				passed = append(passed, r)
			}
		}
		s.pass(x, passed)
	}
	s.land(x)
	s.afterMove(x)
	s.tile(x, from)
}

// how says what caused a move.
type how struct {
	by   *Runner // an ability
	tile content.TileKind
	leap bool
}

// shift moves r because of by's ability: no passing, but it lands.
func (s *State) shift(r *Runner, delta int, by *Runner) {
	if delta < 0 && r != by && !s.canPushBack(by, r) {
		return
	}
	from := r.Pos
	if _, moved := s.place(r, r.Pos+delta, how{by: by}); moved {
		s.land(r)
		s.tile(r, from)
	}
}

// place puts r on a space, or just before the finish if Roro Jonggrang
// stops it there, and records a finish. If Kumbakarna sleeps on the space,
// he wakes, and then puts r just ahead of him. It reports whether r ended up
// somewhere else, and whether it woke him.
func (s *State) place(r *Runner, to int, h how) (woke *Runner, moved bool) {
	if !r.racing() || s.raceOver() {
		return nil, false
	}
	from, finish := r.Pos, s.Board().Length
	to = max(0, min(to, finish))
	if k := s.owner("kumbakarna", r); k != nil && to > 0 && k.Pos == to && to != r.Pos && !s.shelteredAt(to, r) {
		woke = k
		s.put(r, to, h)
		s.emit(ability(k, r, 0))
		to, h = to+1, how{by: k}
	}
	if to == finish && s.falseDawn(r) {
		to = finish - 1
	}
	s.put(r, to, h)
	if r.Pos == finish {
		s.Race.Finished++
		r.Place = s.Race.Finished
		e := event(EvFinished, r)
		e.Place, e.Points = r.Place, s.pointsFor(r.Place)
		s.emit(e)
		if r.RacerID == "cassandra" {
			s.liftCurse()
		}
	} else if woke != nil {
		s.trip(r, woke)
	}
	return woke, r.Pos != from
}

// put moves r's figure, if it isn't there already.
func (s *State) put(r *Runner, to int, h how) {
	if to == r.Pos {
		return
	}
	e := event(EvMoved, r)
	e.From, e.To, e.Leap, e.Tile = r.Pos, to, h.leap, h.tile
	if h.by != nil {
		e.Ability = h.by.RacerID
	}
	r.Pos = to
	s.emit(e)
	s.turnSun(r)
}

// turnSun keeps Phaethon's direction in step with his space, whatever moved
// him there: he is Rising with an even number of corners reached, else
// Falling. A curse stops his bonus, not this.
func (s *State) turnSun(r *Runner) {
	if r.RacerID != "phaethon" || r.Pos == s.Board().Length {
		return
	}
	falling := s.corners(0, r.Pos)%2 == 1
	if falling == r.Falling {
		return
	}
	r.Falling = falling
	e := event(EvFlipped, r)
	if !falling {
		e.Value = 1
	}
	s.emit(e)
}

// tile sets off the tile r rests on after a move that began on from.
func (s *State) tile(r *Runner, from int) {
	if !r.racing() || s.raceOver() {
		return
	}
	space := s.Board().At(r.Pos)
	if space == nil || space.Tile == nil {
		return
	}
	t := *space.Tile
	if t.Kind == content.TileLaurel && r.Pos == from {
		return // it never left
	}
	e := event(EvTile, r)
	e.Tile = t.Kind
	switch t.Kind {
	case content.TileLaurel:
		r.Laurels++
		e.Value = 1
		s.emit(e)
	case content.TileTrip:
		s.emit(e)
		if !r.Tripped {
			r.Tripped = true
			e := event(EvTripped, r)
			e.Tile = t.Kind
			s.emit(e)
		}
	default:
		e.Value = t.N
		if t.Kind == content.TilePitfall {
			e.Value = -t.N
		}
		s.emit(e)
		if _, moved := s.place(r, r.Pos+e.Value, how{tile: t.Kind}); moved {
			s.land(r)
		}
	}
}

func (r *Runner) racing() bool { return r.Place == 0 && !r.Out }

// raceOver: enough racers finished, or nobody is left on the track.
func (s *State) raceOver() bool {
	if s.Race.Finished >= s.Config.FinishersPerRace {
		return true
	}
	return !slices.ContainsFunc(s.Race.Runners, func(r Runner) bool { return r.racing() })
}

func (s *State) pointsFor(place int) int {
	prizes := Prizes[s.Race.Number-1]
	if place >= 1 && place <= len(prizes) {
		return prizes[place-1]
	}
	return 0
}

// has reports whether x is this racer, still racing, with its ability working.
func (s *State) has(x *Runner, racerID string) bool {
	return x.RacerID == racerID && x.racing() && !x.Cursed
}

// owner is the racer whose ability this is, if it is working and could
// apply to x, which is any racer but itself.
func (s *State) owner(racerID string, x *Runner) *Runner {
	for i := range s.Race.Runners {
		if r := &s.Race.Runners[i]; r != x && s.has(r, racerID) {
			return r
		}
	}
	return nil
}

// others: every other racer still racing, in turn order from the active one.
func (s *State) others(x *Runner) []*Runner {
	var out []*Runner
	n := len(s.Race.Runners)
	for k := range n {
		r := &s.Race.Runners[(s.Race.Active+k)%n]
		if r != x && r.racing() {
			out = append(out, r)
		}
	}
	return out
}

// within: the other racers that are lo to hi spaces ahead of x (behind it,
// if negative).
func (s *State) within(x *Runner, lo, hi int) []*Runner {
	var out []*Runner
	for _, r := range s.others(x) {
		if d := r.Pos - x.Pos; lo <= d && d <= hi {
			out = append(out, r)
		}
	}
	return out
}

// leader is whoever else is furthest ahead on the track.
func (s *State) leader(x *Runner) (best *Runner) {
	for _, r := range s.others(x) {
		if best == nil || r.Pos > best.Pos {
			best = r
		}
	}
	return best
}

func (s *State) nearestAhead(x *Runner) (best *Runner) {
	for _, r := range s.others(x) {
		if r.Pos > x.Pos && (best == nil || r.Pos < best.Pos) {
			best = r
		}
	}
	return best
}

// soleFirst: strictly ahead of every other racer, finished ones included.
func (s *State) soleFirst(x *Runner) bool {
	return s.alone(x, func(r Runner) bool { return r.Pos < x.Pos })
}

// soleLast: strictly behind every other racer, finished ones included.
func (s *State) soleLast(x *Runner) bool {
	return s.alone(x, func(r Runner) bool { return r.Pos > x.Pos })
}

func (s *State) alone(x *Runner, than func(Runner) bool) bool {
	n := 0
	for _, r := range s.Race.Runners {
		if r.RacerID == x.RacerID || r.Out {
			continue
		}
		if !than(r) {
			return false
		}
		n++
	}
	return n > 0
}

func event(t EventType, r *Runner) Event {
	return Event{Type: t, PlayerID: r.PlayerID, RacerID: r.RacerID}
}

func ability(r, target *Runner, value int) Event {
	e := event(EvAbility, r)
	e.Value = value
	if target != nil {
		e.Target = target.RacerID
	}
	return e
}

func prompt(r *Runner, kind DecisionKind, d Decision) Decision {
	d.PlayerID, d.RacerID, d.Kind = r.PlayerID, r.RacerID, kind
	return d
}

func idsOf(rs []*Runner) []string {
	var ids []string
	for _, r := range rs {
		ids = append(ids, r.RacerID)
	}
	return ids
}

// runner finds a racer in the current race.
func (s *State) runner(racerID string) *Runner {
	for i := range s.Race.Runners {
		if s.Race.Runners[i].RacerID == racerID {
			return &s.Race.Runners[i]
		}
	}
	return nil
}

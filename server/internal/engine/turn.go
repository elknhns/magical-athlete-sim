package engine

import (
	"slices"

	"github.com/mythmarathon/content"
)

// A turn, in order:
//
//  1. Start (startTurn): a tripped racer loses its turn, and so does a Hare
//     that fell asleep. Until then it
//     doesn't move itself on others' turns either. Then
//     what happens "at the start of my turn", and the powers that replace
//     the roll. A racer that trips here loses this turn's roll instead of
//     its next turn.
//  2. Roll (rollAndMove): the racer rolls and may change the roll. The
//     others react to the final number. Then it moves, and Echo may follow.
//  3. Move (finishMove): first the tile on the space where the racer ends
//     up, then the racers' abilities: passing, landing, "after I move".
//
// Only a racer's own move counts as passing. A move caused by an ability or
// a tile sets off landing abilities, and an ability's move sets off the tile
// it ends on before any other ability. But a tile's move never sets off
// another tile, and each landing ability works once per move, so a chain
// always ends. When several abilities apply, their owners go in turn order
// from the active racer.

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
	s.nameWhale()
	for range 4 * len(s.Race.Runners) {
		a := s.Active()
		if a.RacerID == "cassandra" {
			s.liftCurse()
		}
		if s.settle(); !a.racing() || s.raceOver() {
			s.endTurn()
			return
		}
		// Echo spent this turn when she repeated a roll, so a trip since then
		// costs her the next one.
		spent := s.has(a, "echo") && a.Echoed
		if a.Tripped && !spent {
			s.getUp(a)
		} else if spent || a.Asleep {
			a.Asleep = false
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
	s.settle()
	// Pandora's box may have tripped her or taken her over the finish.
	down := a.Tripped && a.racing() && !s.raceOver()
	if down {
		s.getUp(a)
	}
	if down || !a.racing() || s.raceOver() || s.replaceRoll(a) {
		s.endTurn()
	}
}

// getUp: a lost its turn to a trip, and stands again. A Hare that slept too
// has slept enough.
func (s *State) getUp(a *Runner) {
	a.Tripped, a.Asleep = false, false
	e := event(EvSkipped, a)
	if a.Rising {
		a.Rising, e.Value = false, einherjiGain
	}
	s.emit(e)
}

// endTurn ends the race, or starts the next racer's turn as a new step.
func (s *State) endTurn() {
	s.settle()
	s.leftAlone()
	s.settle()
	if s.raceOver() {
		s.endRace()
		return
	}
	s.passTurn()
	s.step = s.newStep(StepStart)
	s.startTurn()
}

func (s *State) passTurn() {
	a := s.Active()
	a.Echoed = false // Echo's and Skuld's round ends with their own turn
	if a.Again {
		if a.Again = false; a.racing() {
			return
		}
	}
	n := len(s.Race.Runners)
	for k := 1; k <= n; k++ {
		i := (s.Race.Active + k) % n
		if s.Race.Runners[i].racing() {
			newRound := i <= s.Race.Active
			s.Race.Active = i
			if newRound {
				s.switchLights()
			}
			return
		}
	}
}

// red reports whether space n has a traffic light that is red now. No move
// ends on it or goes forward past it along the track, except
// Kumbakarna's bump and Eris's flip.
func (s *State) red(n int) bool {
	at := s.Board().At(n, false)
	return at != nil && at.Tile != nil && at.Tile.Kind == content.TileLight && at.Tile.Green == s.Race.Switched
}

// stopAtRed cuts a move along the track short in front of the first red light.
func (s *State) stopAtRed(from, to int) int {
	for n := from + 1; n <= to; n++ {
		if s.red(n) {
			return n - 1
		}
	}
	return to
}

// switchLights changes every traffic light at the start of a round, that is
// when the turn comes back to whoever went first, or passes them once they are
// out. The traffic hits everyone on a light that turns red: it
// knocks them on along the track, and they trip. (Knocked back, they could end
// up in front of the same light over and over.)
func (s *State) switchLights() {
	b := s.Board()
	if !slices.ContainsFunc(b.Spaces, func(at content.Space) bool { return at.Tile != nil && at.Tile.Kind == content.TileLight }) {
		return
	}
	s.Race.Switched = !s.Race.Switched
	e := Event{Type: EvLights}
	if s.Race.Switched {
		e.Value = 1
	}
	s.emit(e)
	a := s.Active()
	var hit []*Runner
	for _, r := range append([]*Runner{a}, s.others(a)...) {
		if r.racing() && s.red(r.Pos) {
			hit = append(hit, r)
		}
	}
	for _, r := range hit {
		if !s.red(r.Pos) {
			continue // moved off by what happened to another
		}
		e := event(EvTile, r)
		e.Tile, e.Value = content.TileLight, b.At(r.Pos, false).Tile.N
		s.emit(e)
		if s.place(r, r.Pos+e.Value, how{tile: e.Tile}) {
			s.tumble(r, e.Tile)
			s.land(r)
		}
	}
}

// rollAndMove is the active racer's own move, with this many dice. extra is
// what Fenrir strains for.
func (s *State) rollAndMove(dice, extra int) {
	a := s.Active()
	a.Resting = false
	if s.has(a, "tortoise") {
		steps := 3 + s.Race.Bonus
		s.emit(ability(a, nil, steps))
		s.walk(a, steps, 0)
		return
	}
	var rolled []int
	caught := false
	if s.has(a, "munchausen") {
		rolled, caught = s.boast(a)
		s.chime(a, rolled...)
	} else {
		rolled = s.rollFor(a, dice)
	}
	if s.has(a, "leprechaun") && s.ask(prompt(a, DecideReroll, Decision{Roll: total(rolled)})).Use {
		s.emit(ability(a, nil, total(rolled)))
		rolled = s.rollFor(a, dice)
	}
	// A Hare that fell asleep has no move for Skuld to change, and nobody has
	// seen what Munchausen rolled.
	napping := s.has(a, "hare") && dozed(rolled)
	if n := s.owner("skuld", a); n != nil && !n.Echoed && !s.sheltered(a) && !napping && !s.has(a, "munchausen") &&
		s.ask(prompt(n, DecideCarve, Decision{Roll: total(rolled), Targets: []string{a.RacerID}})).Use {
		n.Echoed = true
		s.emit(ability(n, a, total(rolled)))
		rolled = s.rollFor(a, dice)
		napping = s.has(a, "hare") && dozed(rolled)
	}
	if s.raceOver() {
		return // midnight
	}
	v := total(rolled)
	first, last := s.remembered(a, rolled)
	prev := s.Race.LastRoll
	s.Race.LastRoll = last
	if a.RacerID == "ratatoskr" {
		a.Tokens = last
	}
	if extra > 0 && v == 1 {
		s.emit(ability(a, nil, 1))
		s.leave(a, a)
		return
	}
	if v == 6 {
		s.hut(a)
	}
	s.gossip(a, first)
	if !a.racing() || s.raceOver() {
		return
	}

	asleep := s.owner("morpheus", a)
	if !slices.Contains(rolled, 1) || asleep != nil && !s.canTrip(asleep, a) {
		asleep = nil
	}
	if x := s.owner("sphinx", a); x != nil && prev == first && s.canStop(x, a) {
		s.emit(ability(x, a, first))
		if asleep != nil {
			s.spring(a, asleep)
		}
	} else if asleep != nil {
		// Announced first, so that everyone sees why it only moves 1.
		s.emit(ability(asleep, a, 0))
		if !s.has(a, "atalanta") && !napping && !caught {
			s.walk(a, 1, v)
		}
		s.trip(a, asleep)
	} else if !napping && !caught {
		s.moveByRoll(a, v, dice, extra)
	}
	if napping {
		a.Asleep = true
		s.emit(event(EvSlept, a))
	}
	s.repeat(a, last)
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
// Wukong and the Hare throw their dice in turn, so those are their first and
// their last. Two dice thrown at once count as the higher of the two.
func (s *State) remembered(a *Runner, rolled []int) (first, last int) {
	if s.has(a, "wukong") || s.has(a, "hare") {
		return rolled[0], rolled[len(rolled)-1]
	}
	v := slices.Max(rolled)
	return v, v
}

// rollFor rolls for a's move and returns each die. Sun Wukong throws another
// die after every 6, one at a time, and the Hare as long as he dares to.
func (s *State) rollFor(a *Runner, dice int) (rolled []int) {
	throw := func(n int) {
		for range n {
			rolled = append(rolled, s.rollDie())
		}
		e := event(EvRolled, a)
		e.Value, e.Dice, e.Auto = total(rolled), slices.Clone(rolled), s.step.Auto
		s.emit(e)
		s.chime(a, rolled[len(rolled)-n:]...)
	}
	throw(dice)
	for s.has(a, "wukong") && rolled[len(rolled)-1] == 6 {
		s.emit(ability(a, nil, 0))
		s.ask(prompt(a, DecideThrow, Decision{Roll: total(rolled)}))
		throw(1)
	}
	for s.has(a, "hare") && !dozed(rolled) && rolled[len(rolled)-1] < 6 &&
		s.ask(prompt(a, DecidePush, Decision{Roll: total(rolled), Last: rolled[len(rolled)-1]})).Use {
		throw(1)
	}
	return rolled
}

// dozed: the Hare's last die wasn't higher than the one before, so he sleeps.
func dozed(rolled []int) bool {
	n := len(rolled)
	return n > 1 && rolled[n-1] <= rolled[n-2]
}

// sisyphusMax is the most that Sisyphus' boulder adds to his move.
const sisyphusMax = 3

// moveByRoll moves a for a roll of v that nothing interfered with.
func (s *State) moveByRoll(a *Runner, v, dice, extra int) {
	steps := v
	switch {
	case s.has(a, "icarus") && dice == 2 && v >= 10:
		s.emit(ability(a, nil, v))
		s.shift(a, -6, a)
		return
	case s.has(a, "sisyphus") && v == 1:
		back := a.Tokens
		a.Tokens = 0
		s.emit(ability(a, nil, -back))
		s.shift(a, -back, a)
		return
	case s.has(a, "sisyphus"):
		steps += a.Tokens
		a.Tokens = min(a.Tokens+1, sisyphusMax)
	case s.has(a, "pegasus"):
		steps = max(1, steps-1)
	case s.has(a, "hatter") && v == 1:
		if moves := s.onePlaceOn(a); len(moves) > 0 {
			s.emit(ability(a, nil, 0))
			s.reseat(a, moves)
			return
		}
	case s.has(a, "goldilocks") && v == 3:
		a.Again = true
		s.emit(ability(a, nil, 0))
	case s.has(a, "faust") && a.Tokens > 0:
		to, _ := s.reach(a, v+pactSteps, v, a.High)
		if s.ask(prompt(a, DecidePact, Decision{Roll: v, To: to})).Use {
			a.Tokens--
			steps += pactSteps
		}
	case s.has(a, "dracula") && v <= 2:
		if near := s.nearestAhead(a); near != nil && s.ask(prompt(a, DecideBat, Decision{Roll: v, Targets: []string{near.RacerID}, To: near.Pos})).Use {
			s.emit(ability(a, near, 0))
			s.finishMove(a, near.Pos, how{by: a, leap: true, beside: near}, false)
			return
		}
	case s.has(a, "sleipnir") && v == 4:
		steps = 8
	case s.has(a, "einherji"):
		steps += a.Tokens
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
	steps += s.Race.Bonus + extra
	if steps != v {
		s.emit(ability(a, nil, steps))
	}
	if n := s.ringmaster(); n != nil && a.Ring {
		steps += 2
		s.emit(ability(n, a, steps))
	}
	s.walk(a, steps, v)
}

// pactSteps is what a coin buys Faust.
const pactSteps = 2

// stride is where x's walk of this many spaces takes it, if nothing is in the
// way. Springheel doesn't count corners.
func (s *State) stride(x *Runner, steps int, high bool) int {
	b := s.Board()
	if !s.has(x, "springheel") {
		return b.Go(x.Pos, steps, high)
	}
	to := x.Pos
	for range steps {
		for to = b.Go(to, 1, high); b.IsCorner(to, high); {
			to = b.Go(to, 1, high)
		}
	}
	return to
}

// reach is where x gets to by walking this many spaces, on the high road or
// not if the track splits, and who slows it. A red light stops everyone, and a
// roll check and Jormungandr whoever rolled too low.
func (s *State) reach(x *Runner, steps, roll int, high bool) (to int, slowedBy *Runner) {
	b := s.Board()
	to = s.stride(x, steps, high) // maybe past the finish: Naga takes his 1 off the whole move
	if c := s.check(x, to, roll, high); c != 0 {
		to = c
	}
	if j := s.owner("jormungandr", x); j != nil && j.Pos > 0 && roll < serpentRoll && !s.sheltered(x) && !s.has(x, "hermes") {
		if s.together(x, j) {
			return x.Pos, j
		}
		if x.Pos < j.Pos && j.Pos < to && j.High == (high && b.Splits(j.Pos)) {
			to, slowedBy = j.Pos, j
		}
	}
	if red := s.stopAtRed(x.Pos, to); red < to {
		to, slowedBy = red, nil
	}
	if naga := s.owner("naga", x); naga != nil && to > b.Go(x.Pos, 1, high) && !s.sheltered(x) && s.corners(x.Pos, to, high) > 0 {
		if to = b.Go(to, -1, high); to < b.Length {
			slowedBy = naga
		}
	}
	return min(to, b.Length), slowedBy
}

// serpentRoll is what it takes to get past Jormungandr.
const serpentRoll = 4

// check is the space with the roll check that x doesn't get past on its way to
// a space, or 0. It may stand on it already. The first check is the gate of the
// high road: whoever is behind that has passed it. The Tortoise never rolls, so
// it passes none of them.
func (s *State) check(x *Runner, to, roll int, high bool) int {
	b := s.Board()
	if b.Fork == nil || !high {
		return 0
	}
	for n := max(x.Pos, b.Fork.Enter()+1); n < min(to, b.Fork.To); n++ {
		if b.At(n, true).Check > roll {
			return n
		}
	}
	return 0
}

// corners counts the corners a walk enters, on the high road or not.
func (s *State) corners(from, to int, high bool) (n int) {
	for p := from + 1; p <= to; p++ {
		if s.Board().IsCorner(p, high) {
			n++
		}
	}
	return n
}

// road is the one x walks on. Where the track splits, its player chooses, if
// it rolled high enough for the gate; roll is 0 for a move without one.
func (s *State) road(x *Runner, steps, roll int) (high bool) {
	f := s.Board().Fork
	if f == nil || x.Pos >= f.From {
		return x.High
	}
	to, _ := s.reach(x, steps, roll, false)
	up, _ := s.reach(x, steps, roll, true)
	if max(to, up) < f.From {
		return false
	}
	if x.Fell || roll < f.Gate() {
		e := event(EvGate, x)
		e.Value, e.To = f.Gate(), f.Enter()
		if x.Fell {
			e.Tile = content.TilePitfall
		}
		s.emit(e)
		return false
	}
	return s.ask(prompt(x, DecideRoad, Decision{Roll: roll, To: to, ToHigh: up})).Use
}

// walk is x's own move along the track, after a roll or with 0 for none.
func (s *State) walk(x *Runner, steps, roll int) {
	rider := s.hitch(x, steps, roll)
	if rider != nil {
		steps = max(1, steps-1)
	}
	high := s.road(x, steps, roll)
	to, slowedBy := s.reach(x, steps, roll, high)
	stop := s.check(x, s.stride(x, steps, high), roll, high)
	// Jormungandr may have stopped it before it got to a check or a light.
	held := slowedBy != nil && slowedBy.RacerID == "jormungandr"
	if stop != 0 && !held {
		e := event(EvGate, x)
		e.Value, e.To, e.High = s.Board().At(stop, true).Check, stop, true
		s.emit(e)
	}
	if s.has(x, "springheel") {
		if n := s.corners(x.Pos, to, high); n > 0 {
			s.emit(ability(x, nil, 0))
		}
	}
	if slowedBy != nil {
		s.emit(ability(slowedBy, x, 0))
	}
	if want := min(s.stride(x, steps, high), s.Board().Length); !held && s.stopAtRed(x.Pos, want) < want {
		e := event(EvTile, x)
		e.Tile, e.To = content.TileLight, s.stopAtRed(x.Pos, want)+1
		s.emit(e)
	}
	s.finishMove(x, to, how{high: high, hops: s.has(x, "springheel")}, true)
	if rider != nil {
		s.carry(rider, x)
	}
}

// finishMove makes x's own move to a space and everything that follows.
func (s *State) finishMove(x *Runner, to int, h how, passes bool) {
	from := x.Pos
	if !s.place(x, to, h) {
		return
	}
	var passed []*Runner
	if passes {
		passed = keep(s.others(x), func(r *Runner) bool {
			return from < r.Pos && r.Pos < x.Pos && (h.leap || r.High == (h.high && s.Board().Splits(r.Pos)))
		})
	}
	s.tile(x, from)
	s.pass(x, passed)
	s.land(x)
	s.afterMove(x)
}

// how says what caused a move.
type how struct {
	by     *Runner // an ability
	tile   content.TileKind
	leap   bool
	beside *Runner // it goes to this racer's space
	high   bool    // it takes the high road if it comes to the fork
	thrown bool    // it may end up on a red light (see bump)
	hops   bool    // it goes over the corners instead of counting them
}

// shift moves r because of by's ability: no passing, but it lands.
func (s *State) shift(r *Runner, delta int, by *Runner) {
	if delta < 0 && r != by && !s.canPushBack(by, r) {
		return
	}
	if s.push(r, delta, by) {
		s.land(r)
	}
}

// push moves r because of by's ability and sets off the tile there. Unlike
// shift it leaves the landing abilities to the caller.
func (s *State) push(r *Runner, delta int, by *Runner) (moved bool) {
	from := r.Pos
	if moved = s.place(r, s.Board().Go(r.Pos, delta, r.High), how{by: by}); moved {
		s.tile(r, from)
	}
	return moved
}

// place puts r on a space, or just before the finish if Roro Jonggrang
// stops it there, and records a finish. It reports whether r ended up
// somewhere else.
func (s *State) place(r *Runner, to int, h how) (moved bool) {
	if !r.racing() || s.raceOver() {
		return false
	}
	from, finish := r.Pos, s.Board().Length
	to = max(0, min(to, finish))
	if !h.leap && h.beside == nil && !h.thrown {
		to = s.stopAtRed(from, to)
	}
	for s.red(to) && !h.thrown {
		to-- // pushed back onto it: the traffic doesn't let it stay there
	}
	if to == finish && s.falseDawn(r) {
		to = finish - 1
	}
	s.put(r, to, h)
	if r.Pos == finish {
		s.finish(r)
	}
	return r.Pos != from
}

// finish gives r the next place.
func (s *State) finish(r *Runner) {
	s.Race.Finished++
	r.Place = s.Race.Finished
	e := event(EvFinished, r)
	e.Place, e.Points = r.Place, s.pointsFor(r.Place)
	s.emit(e)
	if v := s.owner("valkyrie", r); v != nil && r.Place == 1 {
		v.Coins++
		s.emit(ability(v, r, 1))
	}
	if r.RacerID == "cassandra" {
		s.liftCurse()
	}
}

// put moves r's figure, if it isn't there already.
func (s *State) put(r *Runner, to int, h how) {
	if to == r.Pos {
		return
	}
	if h.tile == "" { // Bunyan only stood where he stopped, not on a tile that moved him on
		s.tread(r)
	}
	e := event(EvMoved, r)
	e.From, e.To, e.Leap, e.Tile = r.Pos, to, h.leap, h.tile
	e.FromHigh = r.High
	switch b := s.Board(); {
	case !b.Splits(to):
		r.High = false
	case h.beside != nil:
		r.High = h.beside.High
	case !b.Splits(r.Pos):
		r.High = h.high
	}
	e.High = r.High
	if f := s.Board().Fork; f != nil && !h.leap {
		e.Via = h.high && e.From < f.From && to >= f.To
		if (e.High || e.FromHigh || e.Via) && min(e.From, to) < f.From {
			e.Skip = f.Enter() - f.From
		}
	}
	if h.hops {
		// If something stopped him on a corner, that one is a step.
		over := s.corners(e.From, to-1, e.High || e.FromHigh || e.Via)
		e.Skip += over
		e.Hops = over > 0
	}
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
	falling := s.corners(0, r.Pos, r.High)%2 == 1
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

// tumble trips r because of a tile. No ability protects against that.
func (s *State) tumble(r *Runner, kind content.TileKind) {
	if !r.Tripped {
		r.Tripped = true
		e := event(EvTripped, r)
		e.Tile = kind
		s.emit(e)
		s.fell(r)
	}
}

// tile sets off the tile r stands on after a move that began on from. It
// reports whether that moved r; the landing abilities are up to the caller.
func (s *State) tile(r *Runner, from int) (moved bool) {
	if !r.racing() || s.raceOver() {
		return false
	}
	space := s.Board().At(r.Pos, r.High)
	if space == nil || space.Tile == nil || space.Tile.Kind == content.TileLight {
		return false
	}
	t := *space.Tile
	if t.Kind == content.TileLaurel && r.Pos == from {
		return false // it never left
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
		s.tumble(r, t.Kind)
	case content.TileVine, content.TileRing, content.TileBoot:
		e.To = t.To
		s.emit(e)
		return s.place(r, t.To, how{tile: t.Kind, leap: true})
	default:
		e.Value = t.N
		if t.Kind == content.TilePitfall {
			e.Value = -t.N
		}
		s.emit(e)
		to := s.Board().Go(r.Pos, e.Value, r.High)
		// Whoever slides back out of the high road has to take the low one.
		r.Fell = r.Fell || r.High && to < s.Board().Fork.From
		return s.place(r, to, how{tile: t.Kind})
	}
	return false
}

func (r *Runner) racing() bool { return r.Place == 0 && !r.Out }

// raceOver: enough racers finished, or nobody is left on the track who can.
func (s *State) raceOver() bool {
	if s.Race.Burnt || s.Race.Finished >= s.Config.FinishersPerRace {
		return true
	}
	var left []*Runner
	for i := range s.Race.Runners {
		if r := &s.Race.Runners[i]; r.racing() {
			left = append(left, r)
		}
	}
	return len(left) == 0 || len(left) == 1 && s.stranded(left[0])
}

// stranded: x is the Tortoise in front of a roll check. It never rolls, so only
// another racer can get it past.
func (s *State) stranded(x *Runner) bool {
	return s.has(x, "tortoise") && x.High && s.check(x, x.Pos+1, 0, true) == x.Pos
}

func (s *State) pointsFor(place int) int {
	prizes := Prizes[s.Race.Number-1]
	if s.runner("valkyrie") != nil && place >= 1 && place <= 2 {
		place = 3 - place // all race long, whatever happens to her
	}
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

// together: a and b stand on the same space. The two ways over a crossing
// are one space, the two roads at a fork are not.
func (s *State) together(a, b *Runner) bool {
	if t := s.Board().Twin(a.Pos); t != 0 && t == b.Pos {
		return true
	}
	return a.Pos == b.Pos && a.High == b.High
}

// ahead is how many spaces r is ahead of x (behind it, if negative), along
// the road. There is no way from one road of a fork to the other, so ok is
// false between them. For who is in front, compare Pos: it says how close the
// finish is on either road.
func (s *State) ahead(x, r *Runner) (d int, ok bool) {
	if s.together(x, r) {
		return 0, true
	}
	d = r.Pos - x.Pos
	b := s.Board()
	if b.Fork == nil {
		return d, true
	}
	if b.Splits(x.Pos) && b.Splits(r.Pos) && x.High != r.High {
		return 0, false
	}
	if skip := b.Fork.Enter() - b.Fork.From; r.High && x.Pos < b.Fork.From {
		d -= skip
	} else if x.High && r.Pos < b.Fork.From {
		d += skip
	}
	return d, true
}

// near reports whether r is lo to hi spaces ahead of x (behind it, if
// negative). 0 is x's own space.
func (s *State) near(x, r *Runner, lo, hi int) bool {
	d, ok := s.ahead(x, r)
	return ok && lo <= d && d <= hi
}

// within: the other racers that are lo to hi spaces ahead of x.
func (s *State) within(x *Runner, lo, hi int) []*Runner {
	return keep(s.others(x), func(r *Runner) bool { return s.near(x, r, lo, hi) })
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

// soleLast: strictly behind every other racer, finished ones included.
func (s *State) soleLast(x *Runner) bool {
	n := 0
	for _, r := range s.Race.Runners {
		if r.RacerID == x.RacerID || r.Out {
			continue
		}
		if r.Pos <= x.Pos {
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

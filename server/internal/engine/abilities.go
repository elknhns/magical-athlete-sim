package engine

import (
	"slices"
	"sort"
)

// The racers' abilities, grouped by when they happen. What the players read
// is in content/racers.json; docs/roster-v2.md has the finer rulings.

// ---- Before the race ----

// setOff is what x's ability does before anyone rolls.
func (s *State) setOff(x *Runner) []Event {
	switch x.RacerID {
	case "sisyphus":
		x.Coins = 3
	case "andvari":
		x.Ring = true
	case "pegasus":
		for !s.Board().IsCorner(x.Pos, false) {
			x.Pos++
		}
		e := event(EvMoved, x)
		e.To, e.Leap, e.Ability = x.Pos, true, x.RacerID
		return []Event{ability(x, nil, 0), e}
	}
	return nil
}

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
	case s.has(a, "davyjones") && !a.UsedOnce:
		targets := keep(s.touchable(a, s.within(a, 0, 3)), func(r *Runner) bool {
			return r.Pos > 0 && !s.has(r, "hermes") && !s.has(r, "gatotkaca")
		})
		if t := s.choose(a, DecideDrag, targets); t != nil {
			a.UsedOnce = true
			lost := min(2, s.pointsOf(t))
			t.Coins -= lost
			s.emit(ability(a, t, lost))
			s.place(t, 0, how{by: a, leap: true})
			s.place(a, 0, how{by: a, leap: true})
		}
	case s.has(a, "njord"):
		// Unlike the others he acts either way: it's which way the wind blows.
		sails := s.touchable(a, s.others(a))
		if len(sails) == 0 {
			return
		}
		way := 1
		if s.ask(prompt(a, DecideWind, Decision{Targets: idsOf(sails)})).Use {
			way = -1
		}
		s.emit(ability(a, nil, way))
		for _, r := range sails {
			if r.racing() && !s.sheltered(r) && (way > 0 || r.Pos > 0) {
				s.shift(r, way, a)
			}
		}
	case s.has(a, "kidul"):
		if tide := keep(s.others(a), func(r *Runner) bool { return r.Pos < a.Pos }); slices.ContainsFunc(tide, func(r *Runner) bool { return r.Pos > 0 }) {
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
		if o := in[len(in)-1-i]; o.Pos != r.Pos {
			moves = append(moves, r.takesPlaceOf(o))
		}
	}
	return moves
}

func (r *Runner) takesPlaceOf(o *Runner) Move {
	return Move{RacerID: r.RacerID, From: r.Pos, To: o.Pos, FromHigh: r.High, High: o.High}
}

// swap moves several racers at once. It sets off nothing by itself.
func (s *State) swap(by *Runner, moves []Move) {
	for _, m := range moves {
		r := s.runner(m.RacerID)
		r.Pos, r.High = m.To, m.High
	}
	e := event(EvSwapped, by)
	e.Ability, e.Moves = by.RacerID, moves
	s.emit(e)
	for _, m := range moves {
		s.turnSun(s.runner(m.RacerID))
		if m.To < m.From {
			s.suffer(s.runner(m.RacerID))
		}
	}
}

// replaceRoll offers a the power it has instead of a normal roll. It
// reports whether that made the turn's move; if a declines, it rolls.
func (s *State) replaceRoll(a *Runner) bool {
	dice, extra := 1, 0
	switch {
	case s.has(a, "icarus"):
		if s.ask(prompt(a, DecideDice, Decision{})).Use {
			dice = 2
		}
	case s.has(a, "fenrir"):
		if s.ask(prompt(a, DecideStrain, Decision{})).Use {
			extra = 4
		}
	case s.has(a, "hanuman") && !a.UsedOnce:
		l := s.leader(a)
		if l == nil || l.Pos <= a.Pos {
			return false
		}
		if s.ask(prompt(a, DecideLeap, Decision{Targets: []string{l.RacerID}, To: l.Pos})).Use {
			a.UsedOnce = true
			s.emit(ability(a, l, 0))
			s.finishMove(a, l.Pos, how{by: a, leap: true, beside: l}, true)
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
			s.makeRoom()
			return true
		}
	case s.has(a, "kancil"):
		targets := s.within(a, 1, 5)
		if len(targets) == 0 {
			return false
		}
		if t := s.choose(a, DecideJump, targets); t != nil {
			s.emit(ability(a, t, 0))
			s.finishMove(a, t.Pos, how{by: a, leap: true, beside: t}, false)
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
			s.walk(a, 2, 0)
			return true
		}
	default:
		return false
	}
	s.rollAndMove(dice, extra)
	return true
}

// ---- When someone else rolls ----

// earshot is how far away Echo hears another racer.
const earshot = 3

// repeat: a has rolled this die and made its move. If that ended close enough
// for Echo to hear, she may move as far, instead of rolling on her own turn.
func (s *State) repeat(a *Runner, die int) {
	e := s.owner("echo", a)
	if e == nil || e.Echoed || e.Tripped || s.raceOver() || !s.near(e, a, -earshot, earshot) {
		return
	}
	to, _ := s.reach(e, die, 0, e.High)
	if s.ask(prompt(e, DecideEcho, Decision{Roll: die, Targets: []string{a.RacerID}, To: to})).Use {
		e.Echoed = true
		s.emit(ability(e, a, die))
		s.walk(e, die, 0) // the roll was another's, so it opens no gate
	}
}

// gossip: a has rolled this die. If it is Ratatoskr's number, he may swap
// places with a before it moves, if a is ahead of him.
func (s *State) gossip(a *Runner, die int) {
	r := s.owner("ratatoskr", a)
	if r == nil || r.Tokens != die || a.Pos <= r.Pos || s.raceOver() || s.sheltered(a) || s.has(a, "hermes") || s.has(a, "gatotkaca") {
		return
	}
	if s.ask(prompt(r, DecideGossip, Decision{Roll: die, Targets: []string{a.RacerID}, To: a.Pos})).Use {
		s.emit(ability(r, a, die))
		s.trade(r, a)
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
		case s.has(r, "kuntilanak") && s.near(r, x, 1, 2):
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
			s.leave(r, x)
		}
	}
}

// leave takes r out of the race because of by.
func (s *State) leave(r, by *Runner) {
	r.Out = true
	if r.RacerID == "cassandra" {
		s.liftCurse()
	}
	e := event(EvFerried, r)
	e.Ability = by.RacerID
	s.emit(e)
	// The ring goes back to Andvari, or is lost with him.
	if n := s.runner("andvari"); r.Ring {
		r.Ring = false
		if n != nil && n.racing() {
			n.Ring = true
		}
	}
}

// ---- When someone lands ----

// land sets off the landing abilities for x, which just ended a move and has
// had the tile there. They don't work on the start space, where everyone
// stands together. One that moves x sets off the tile x comes to.
func (s *State) land(x *Runner) { s.arrive(x, false) }

// arrive is land for a racer that Kumbakarna may have bumped already.
func (s *State) arrive(x *Runner, bumped bool) {
	dragged := false
	for again := true; again; {
		again = false
		for _, o := range s.others(x) {
			if !x.racing() || s.raceOver() {
				return
			}
			same := x.Pos > 0 && s.together(x, o)
			switch {
			case s.has(o, "horseman") && same:
				s.spring(x, o)
			case s.has(o, "achilles") && same:
				s.spring(o, o)
			case s.has(o, "kraken") && s.near(o, x, 1, 3) && !dragged:
				dragged = true
				if s.canPushBack(o, x) {
					s.emit(ability(o, x, 0))
					from := x.Pos
					s.place(x, o.Pos, how{by: o, beside: o})
					s.tile(x, from)
					again = true
				}
			case s.has(o, "kumbakarna") && same:
				if !bumped {
					s.emit(ability(o, x, 0))
				}
				s.bump(o, x, bumped)
				bumped, again = true, true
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
	if x.RacerID == "kumbakarna" {
		s.makeRoom()
	}
	s.fight(x)
	s.takeRing(x)
}

// fight: an Einherji trips when he and another racer meet on a space.
func (s *State) fight(x *Runner) {
	if x.Pos == 0 || !x.racing() {
		return
	}
	if s.has(x, "einherji") && len(s.within(x, 0, 0)) > 0 {
		s.spring(x, x)
	} else if e := s.owner("einherji", x); e != nil && s.together(e, x) {
		s.spring(e, e)
	}
}

// ringmaster is Andvari if his ring has its power. It keeps that when he has
// finished or left, but not while he is cursed.
func (s *State) ringmaster() *Runner {
	if n := s.runner("andvari"); n != nil && !n.Cursed {
		return n
	}
	return nil
}

// takeRing: x ended a move, and takes Andvari's ring from its bearer there.
func (s *State) takeRing(x *Runner) {
	n := s.ringmaster()
	if n == nil || x.Pos == 0 || x.Ring || !x.racing() || s.raceOver() || s.sheltered(x) {
		return
	}
	for _, b := range s.within(x, 0, 0) {
		if b.Ring {
			b.Ring, x.Ring = false, true
			s.emit(ability(n, x, 0))
		}
	}
}

// bump puts x just ahead of Kumbakarna, off the space they share, and trips it.
// It goes for every racer, like the space itself: protection only saves x from
// the trip. The tile ahead can bring x straight back, and he would bump it
// there again, without end. Such a loop is played once and then stops, which
// leaves x on that tile. So again, for a racer he has bumped already, only
// moves it. A red light doesn't keep x off either: it stays there, tripped,
// until the traffic knocks it on when the light turns red again.
func (s *State) bump(k, x *Runner, again bool) {
	safe := s.sheltered(x)
	from := x.Pos
	s.place(x, s.Board().Go(x.Pos, 1, x.High), how{by: k, high: x.High, thrown: true})
	if again {
		return
	}
	if !safe {
		s.trip(x, k)
	}
	s.tile(x, from)
}

// makeRoom bumps everyone off Kumbakarna's space, however they came to share
// it: he landed there, racers were swapped, or a curse on him has ended.
func (s *State) makeRoom() {
	k := s.runner("kumbakarna")
	if k == nil || !s.has(k, "kumbakarna") || k.Pos == 0 || s.raceOver() {
		return
	}
	under := s.within(k, 0, 0)
	if len(under) == 0 {
		return
	}
	s.emit(ability(k, nil, len(under)))
	// Barong protects his companions from the trip even if he goes first.
	safe := map[*Runner]bool{}
	for _, r := range under {
		safe[r] = s.sheltered(r)
	}
	for _, r := range under {
		if s.together(r, k) {
			from := r.Pos
			s.bump(k, r, true)
			if r.Pos != from {
				s.tile(r, from)
				s.arrive(r, true)
			}
			if !safe[r] {
				s.trip(r, k)
			}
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
			if s.together(r, x) {
				s.shift(r, -2, x)
			}
		}
	case s.has(x, "tuyul") && !x.UsedOnce && x.Pos > 0:
		if t := s.richest(s.touchable(x, s.within(x, 0, 0))); t != nil {
			x.UsedOnce = true
			t.Coins--
			x.Coins++
			s.emit(ability(x, t, 1))
		}
	case s.has(x, "loki"):
		targets := keep(s.touchable(x, s.within(x, 1, 1)), func(r *Runner) bool {
			return !s.has(r, "hermes") && !s.has(r, "gatotkaca") // it would move them back
		})
		if t := s.choose(x, DecideSwap, targets); t != nil {
			s.emit(ability(x, t, 0))
			s.trade(x, t)
		}
	}
}

// trade: x swaps places with t, and both of them land.
func (s *State) trade(x, t *Runner) {
	mine, theirs := x.Pos, t.Pos
	s.swap(x, []Move{x.takesPlaceOf(t), t.takesPlaceOf(x)})
	s.tile(x, mine)
	s.tile(t, theirs)
	s.land(x)
	s.land(t)
}

// ---- Once things have calmed down ----

// settle is what has to wait until a move or a start of a turn is over: Hel's
// moves, Kumbakarna's room, and Surtr's count if a curse kept him from it.
func (s *State) settle() {
	s.doom()
	s.makeRoom()
	for ; s.Race.Fallen > 0 && !s.raceOver(); s.Race.Fallen-- {
		if h := s.runner("hel"); h != nil && s.has(h, "hel") && !h.Tripped {
			s.emit(ability(h, nil, helSteps))
			s.shift(h, helSteps, h)
			s.makeRoom()
		}
	}
	s.Race.Fallen = 0
}

// helSteps is how far Hel moves for every other racer that trips.
const helSteps = 3

// ragnarok is how many trips Surtr waits for.
const ragnarok = 5

// fell: r just tripped, whatever the cause.
func (s *State) fell(r *Runner) {
	s.suffer(r)
	if s.has(r, "einherji") {
		r.Tokens += 2
	}
	if h := s.owner("hel", r); h != nil {
		s.Race.Fallen++
	}
	if t := s.runner("surtr"); t != nil && t.racing() {
		t.Tokens++
		s.doom()
	}
}

// doom: Surtr ends the race once enough racers have tripped.
func (s *State) doom() {
	t := s.runner("surtr")
	if t == nil || !s.has(t, "surtr") || t.Tokens < ragnarok || s.raceOver() {
		return
	}
	t.Coins += 3
	s.emit(ability(t, nil, 3))
	s.Race.Burnt = true
}

// lastRites is what abilities do when the race is over.
func (s *State) lastRites() {
	if v := s.runner("vidar"); v != nil && s.has(v, "vidar") &&
		!slices.ContainsFunc(s.others(v), func(r *Runner) bool { return r.Pos > v.Pos }) {
		v.Coins += 3
		s.emit(ability(v, nil, 3))
	}
	if n := s.ringmaster(); n != nil {
		for i := range s.Race.Runners {
			if r := &s.Race.Runners[i]; r.Ring && s.pointsOf(r)+s.pointsFor(r.Place) > 0 {
				r.Coins--
				s.emit(ability(n, r, -1))
			}
		}
	}
}

// falseDawn: Roro Jonggrang may stop r just before the finish.
func (s *State) falseDawn(r *Runner) bool {
	j := s.owner("jonggrang", r)
	if j == nil || j.UsedOnce || s.sheltered(r) || s.has(r, "hermes") {
		return false
	}
	// There is no room for r before the finish if Kumbakarna sleeps there.
	if k := s.owner("kumbakarna", r); k != nil && k.Pos == s.Board().Length-1 {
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
func (s *State) sheltered(x *Runner) bool {
	if s.has(x, "barong") {
		return true
	}
	b := s.owner("barong", x)
	return b != nil && s.together(b, x)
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
	s.fell(r)
}

// suffer: r tripped or was moved back, which is how Don Quixote earns points.
func (s *State) suffer(r *Runner) {
	if s.has(r, "quixote") {
		r.Coins++
		s.emit(ability(r, nil, 1))
	}
}

// pointsOf is what r's player has to lose: earlier races, and this one so far.
func (s *State) pointsOf(r *Runner) int {
	return max(0, s.player(r.PlayerID).Score+r.Laurels+r.Coins)
}

// richest is the racer whose player has the most points to steal, or nil if
// none of them has any.
func (s *State) richest(rs []*Runner) (best *Runner) {
	most := 0
	for _, r := range rs {
		if n := s.pointsOf(r); n > most {
			best, most = r, n
		}
	}
	return best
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

package engine

// A turn, in order:
//
//  1. Turn start: a tripped racer skips its turn, and so does the Hare in
//     sole 1st place. The Pied Piper may lure a racer (prompt).
//  2. Roll: the Tortoise moves a fixed amount instead. Any roll of a 6 by
//     someone else makes Baba Yaga hop. The Leprechaun may reroll and Sun
//     Wukong may double (prompts).
//  3. Main move: Medusa stops racers passing her. Dracula and Robin Hood
//     get their bonuses from the racers they passed.
//  4. Landing: the Headless Horseman trips, the Kraken drags.
//  5. Cyclops stomps the racers on his space.
//
// Only the main move counts as passing. Moves caused by abilities never
// trigger pass abilities, and each sets off landing triggers once, so a
// chain of abilities always ends.

// DecisionKind says which ability is asking.
type DecisionKind string

const (
	DecideLure   DecisionKind = "lure"   // Pied Piper: pull one of Targets, or not
	DecideReroll DecisionKind = "reroll" // Leprechaun: reroll Roll, or keep it
	DecideDouble DecisionKind = "double" // Sun Wukong: move double Roll, or not
)

// Decision is an open ability prompt for the active player. Declining is
// always allowed, and is what happens on a timeout.
type Decision struct {
	PlayerID string       `json:"playerId"`
	RacerID  string       `json:"racerId"`
	Kind     DecisionKind `json:"kind"`
	Targets  []string     `json:"targets,omitempty"` // lure: racers in reach
	Roll     int          `json:"roll,omitempty"`    // reroll, double: the roll so far
}

const lureReach = 3

// Roll takes the active player's turn: roll the die (or make the
// Tortoise's fixed move) and resolve it, unless a roll prompt opens.
func (s *State) Roll(playerID string) ([]Event, error) {
	a := s.Active()
	if a == nil {
		return nil, ErrWrongPhase
	}
	if a.PlayerID != playerID {
		return nil, ErrNotYourTurn
	}
	if s.Race.Decision != nil {
		return nil, ErrDecide
	}
	return s.roll(false), nil
}

// Decide answers the open prompt. use=false declines; target is the racer
// to lure.
func (s *State) Decide(playerID string, use bool, target string) ([]Event, error) {
	d := s.Race.Decision
	if s.Phase != PhaseRacing || d == nil {
		return nil, ErrNoDecision
	}
	if d.PlayerID != playerID {
		return nil, ErrNotYourTurn
	}
	if use && d.Kind == DecideLure && indexOf(d.Targets, target) < 0 {
		return nil, ErrBadTarget
	}
	return s.decide(use, target), nil
}

// AutoAct plays for the active player when their time runs out: decline
// the open prompt, or roll and take the defaults for the whole turn.
func (s *State) AutoAct() ([]Event, error) {
	if s.Phase != PhaseRacing {
		return nil, ErrWrongPhase
	}
	if d := s.Race.Decision; d != nil {
		ev := []Event{{Type: EvDeclined, PlayerID: d.PlayerID, RacerID: d.RacerID, Auto: true}}
		return append(ev, s.decide(false, "")...), nil
	}
	return s.roll(true), nil
}

func (s *State) roll(auto bool) []Event {
	a := s.Active()
	if a.RacerID == "tortoise" {
		steps := 3
		if s.soleLast(a) {
			steps = 5
		}
		ev := []Event{{Type: EvAbility, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: steps, Auto: auto}}
		return append(ev, s.mainMove(steps)...)
	}

	v := s.rollDie()
	ev := []Event{{Type: EvRolled, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: v, Auto: auto}}
	ev = append(ev, s.onRolled(a, v)...)
	if s.raceOver() {
		return append(ev, s.endRace()...)
	}

	kind := DecisionKind("")
	switch {
	case a.RacerID == "leprechaun":
		kind = DecideReroll
	case a.RacerID == "wukong" && !a.UsedOnce:
		kind = DecideDouble
	}
	if kind == "" || auto {
		return append(ev, s.mainMove(s.steps(a, v))...)
	}
	s.Race.Roll = v
	s.Race.Decision = &Decision{PlayerID: a.PlayerID, RacerID: a.RacerID, Kind: kind, Roll: v}
	return ev
}

func (s *State) decide(use bool, target string) []Event {
	d := *s.Race.Decision
	s.Race.Decision = nil
	a := s.Active()
	roll := s.Race.Roll
	s.Race.Roll = 0

	switch d.Kind {
	case DecideLure:
		if !use {
			return nil
		}
		t := s.runner(target)
		ev := []Event{{Type: EvAbility, PlayerID: a.PlayerID, RacerID: a.RacerID, Target: t.RacerID}}
		return append(ev, s.shift(t, a.Pos-t.Pos, a.RacerID)...)

	case DecideReroll:
		if !use {
			return s.mainMove(s.steps(a, roll))
		}
		v := s.rollDie()
		ev := []Event{
			{Type: EvAbility, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: roll},
			{Type: EvRolled, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: v},
		}
		ev = append(ev, s.onRolled(a, v)...)
		if s.raceOver() {
			return append(ev, s.endRace()...)
		}
		return append(ev, s.mainMove(s.steps(a, v))...)

	default: // DecideDouble
		if !use {
			return s.mainMove(roll)
		}
		a.UsedOnce = true
		ev := []Event{{Type: EvAbility, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: roll * 2}}
		return append(ev, s.mainMove(roll*2)...)
	}
}

// steps is how far a roll moves the racer.
func (s *State) steps(a *Runner, roll int) int {
	if a.RacerID == "hare" {
		return roll + 2
	}
	return roll
}

// onRolled: Baba Yaga hops 2 whenever someone else rolls a 6.
func (s *State) onRolled(roller *Runner, v int) []Event {
	if v != 6 {
		return nil
	}
	b := s.racing("babayaga")
	if b == nil || b == roller {
		return nil
	}
	ev := []Event{{Type: EvAbility, PlayerID: b.PlayerID, RacerID: b.RacerID, Target: roller.RacerID}}
	return append(ev, s.shift(b, 2, b.RacerID)...)
}

// mainMove moves the active racer on its own turn, resolves everything that
// follows, and ends the turn.
func (s *State) mainMove(steps int) []Event {
	a := s.Active()
	from := a.Pos
	to := min(from+steps, s.Config.TrackLength)

	var stoppedBy *Runner
	if m := s.racing("medusa"); m != nil && m != a && from < m.Pos && m.Pos+1 < to {
		to, stoppedBy = m.Pos+1, m
	}
	// The leader is whoever else is furthest ahead before the move.
	var passed []*Runner
	leaderPos := -1
	for _, r := range s.others(a) {
		if from < r.Pos && r.Pos < to {
			passed = append(passed, r)
		}
		leaderPos = max(leaderPos, r.Pos)
	}

	ev := s.place(a, to)
	if stoppedBy != nil {
		ev = append(ev, Event{Type: EvAbility, PlayerID: stoppedBy.PlayerID, RacerID: stoppedBy.RacerID, Target: a.RacerID})
	}

	bonus := 0
	switch a.RacerID {
	case "dracula":
		if len(passed) > 0 {
			bonus = len(passed)
			ev = append(ev, Event{Type: EvAbility, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: bonus})
		}
	case "robin":
		for _, r := range passed {
			if r.Pos == leaderPos {
				ev = append(ev, Event{Type: EvAbility, PlayerID: a.PlayerID, RacerID: a.RacerID, Target: r.RacerID})
				ev = append(ev, s.shift(r, -1, a.RacerID)...)
				bonus = 1
				break
			}
		}
	}
	if bonus > 0 && a.Place == 0 && !s.raceOver() {
		ev = append(ev, s.place(a, min(a.Pos+bonus, s.Config.TrackLength))...)
	}
	ev = append(ev, s.land(a)...)

	if a.RacerID == "cyclops" && a.Place == 0 && !s.raceOver() {
		var victims []*Runner
		for _, r := range s.others(a) {
			if r.Pos == a.Pos {
				victims = append(victims, r)
			}
		}
		if len(victims) > 0 {
			ev = append(ev, Event{Type: EvAbility, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: len(victims)})
			for _, r := range victims {
				ev = append(ev, s.shift(r, -2, a.RacerID)...)
			}
		}
	}
	return append(ev, s.endTurn()...)
}

// shift is a move caused by an ability (by): no passing, but it lands.
func (s *State) shift(r *Runner, delta int, by string) []Event {
	if r.Place != 0 || s.raceOver() {
		return nil
	}
	to := max(0, min(r.Pos+delta, s.Config.TrackLength))
	if to == r.Pos {
		return nil
	}
	ev := s.place(r, to)
	ev[0].Ability = by
	return append(ev, s.land(r)...)
}

// place puts r on space to and records a finish.
func (s *State) place(r *Runner, to int) []Event {
	from := r.Pos
	r.Pos = to
	ev := []Event{{Type: EvMoved, PlayerID: r.PlayerID, RacerID: r.RacerID, From: from, To: to}}
	if r.Pos >= s.Config.TrackLength && r.Place == 0 {
		s.Race.Finished++
		r.Place = s.Race.Finished
		ev = append(ev, Event{Type: EvFinished, PlayerID: r.PlayerID, RacerID: r.RacerID, Place: r.Place, Points: s.pointsFor(r.Place)})
	}
	return ev
}

// land resolves landing triggers for x, owners in turn order from the
// active racer.
func (s *State) land(x *Runner) []Event {
	if x.Place != 0 || s.raceOver() {
		return nil
	}
	var ev []Event
	n := len(s.Race.Runners)
	for k := range n {
		o := &s.Race.Runners[(s.Race.Active+k)%n]
		if o == x || o.Place != 0 {
			continue
		}
		switch o.RacerID {
		case "horseman":
			if x.Pos == o.Pos && !x.Tripped {
				x.Tripped = true
				ev = append(ev, Event{Type: EvTripped, PlayerID: x.PlayerID, RacerID: x.RacerID, Ability: o.RacerID})
			}
		case "kraken":
			if x.Pos == o.Pos+1 {
				ev = append(ev, Event{Type: EvAbility, PlayerID: o.PlayerID, RacerID: o.RacerID, Target: x.RacerID})
				moved := s.place(x, o.Pos)
				moved[0].Ability = o.RacerID
				ev = append(ev, moved...)
				// Landing on the Kraken's own space can't set it off again.
				return append(ev, s.land(x)...)
			}
		}
	}
	return ev
}

func (s *State) endTurn() []Event {
	if s.raceOver() {
		return s.endRace()
	}
	s.advanceTurn()
	return s.beginTurn()
}

// beginTurn skips turns that are lost, then opens the Pied Piper's prompt.
func (s *State) beginTurn() []Event {
	var ev []Event
	for range 4 * len(s.Race.Runners) {
		a := s.Active()
		switch {
		case a.Tripped:
			a.Tripped = false
			ev = append(ev, Event{Type: EvSkipped, PlayerID: a.PlayerID, RacerID: a.RacerID, Ability: "horseman"})
		case a.RacerID == "hare" && s.soleFirst(a):
			ev = append(ev, Event{Type: EvSkipped, PlayerID: a.PlayerID, RacerID: a.RacerID, Ability: "hare"})
		default:
			if a.RacerID == "piper" {
				var targets []string
				for _, r := range s.others(a) {
					if r.Pos < a.Pos && r.Pos >= a.Pos-lureReach {
						targets = append(targets, r.RacerID)
					}
				}
				if len(targets) > 0 {
					s.Race.Decision = &Decision{PlayerID: a.PlayerID, RacerID: a.RacerID, Kind: DecideLure, Targets: targets}
				}
			}
			return ev
		}
		s.advanceTurn()
	}
	return ev
}

func (s *State) advanceTurn() {
	n := len(s.Race.Runners)
	for k := 1; k <= n; k++ {
		i := (s.Race.Active + k) % n
		if s.Race.Runners[i].Place == 0 {
			s.Race.Active = i
			return
		}
	}
}

func (s *State) raceOver() bool {
	return s.Race.Finished >= s.Config.FinishersPerRace || s.Race.Finished == len(s.Race.Runners)
}

func (s *State) pointsFor(place int) int {
	if place >= 1 && place <= len(s.Config.Points) {
		return s.Config.Points[place-1]
	}
	return 0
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

// racing is runner, but only while that racer hasn't finished.
func (s *State) racing(racerID string) *Runner {
	if r := s.runner(racerID); r != nil && r.Place == 0 {
		return r
	}
	return nil
}

// others: every other racer still racing, in turn order from the active one.
func (s *State) others(x *Runner) []*Runner {
	var out []*Runner
	n := len(s.Race.Runners)
	for k := range n {
		r := &s.Race.Runners[(s.Race.Active+k)%n]
		if r != x && r.Place == 0 {
			out = append(out, r)
		}
	}
	return out
}

// soleFirst: strictly ahead of every other racer, finished ones included.
func (s *State) soleFirst(x *Runner) bool {
	for _, r := range s.Race.Runners {
		if r.RacerID != x.RacerID && r.Pos >= x.Pos {
			return false
		}
	}
	return len(s.Race.Runners) > 1
}

// soleLast: strictly behind every other racer, finished ones included.
func (s *State) soleLast(x *Runner) bool {
	for _, r := range s.Race.Runners {
		if r.RacerID != x.RacerID && r.Pos <= x.Pos {
			return false
		}
	}
	return len(s.Race.Runners) > 1
}

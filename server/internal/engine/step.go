package engine

import "slices"

// The rules in turn.go and abilities.go read straight through, yet any of
// them may stop to ask a player something, in the middle of someone else's
// turn too. That works by replaying. A Step remembers the race and the dice
// as they were when it began, and the answers given so far. ask stops the
// step when there is no answer yet; when the answer comes, the step runs
// again from its start and gets one question further. The same dice and the
// same answers always give the same events, so the ones already sent are
// just left out the second time.
//
// A Step is plain data, so an open prompt survives a restart.
type Step struct {
	Kind    StepKind `json:"kind"`
	Auto    bool     `json:"auto,omitempty"` // time ran out: the active player gets no prompts
	Race    Race     `json:"race"`
	RNG     []byte   `json:"rng"`
	Answers []Answer `json:"answers"`
	Sent    int      `json:"sent"` // events already sent

	dice  []int
	asked int // questions asked in this run
	first int // where this step's events start in State.out
}

type StepKind string

const (
	StepStart StepKind = "start" // the start of a turn, up to the roll
	StepRoll  StepKind = "roll"  // the roll and everything after it
)

type Answer struct {
	Use    bool   `json:"use,omitempty"`
	Target string `json:"target,omitempty"`
	Throw  int    `json:"throw,omitempty"` // how the player threw the dice that follow
}

type paused struct{}

func (r Race) clone() Race {
	r.Runners = slices.Clone(r.Runners)
	return r
}

func (s *State) newStep(kind StepKind) *Step {
	return &Step{Kind: kind, Race: s.Race.clone(), RNG: slices.Clone(s.RNG), Answers: []Answer{}, dice: s.dice, first: len(s.out)}
}

// play runs p until it ends or needs an answer, and returns what's new.
func (s *State) play(p *Step) (events []Event) {
	sent := p.Sent
	p.asked, p.first = 0, 0
	s.Pending, s.step, s.out = nil, p, nil
	defer func() {
		if r := recover(); r != nil {
			if _, ok := r.(paused); !ok {
				panic(r)
			}
			// s.step may be a later step than p by now.
			s.Pending = s.step
			s.Pending.Sent = len(s.out) - s.step.first
		}
		events = s.out[sent:]
		s.step, s.out = nil, nil
	}()
	switch p.Kind {
	case StepStart:
		s.startTurn()
	case StepRoll:
		s.rollAndMove(1, 0)
		s.endTurn()
	}
	return nil
}

// answer resumes the step that the open prompt interrupted.
func (s *State) answer(a Answer, auto bool) []Event {
	p := s.Pending
	s.Race, s.RNG, s.dice = p.Race.clone(), slices.Clone(p.RNG), p.dice
	p.Answers = append(p.Answers, a)
	p.Auto = p.Auto || auto
	return s.play(p)
}

// ask puts d to its player.
func (s *State) ask(d Decision) Answer {
	if s.raceOver() {
		return Answer{}
	}
	p := s.step
	if p.asked < len(p.Answers) {
		p.asked++
		s.stir(p.Answers[p.asked-1].Throw)
		return p.Answers[p.asked-1]
	}
	if p.Auto && d.PlayerID == s.Active().PlayerID {
		p.Answers = append(p.Answers, Answer{})
		p.asked++
		return Answer{}
	}
	s.Race.Decision = &d
	panic(paused{})
}

func (s *State) emit(e Event) { s.out = append(s.out, e) }

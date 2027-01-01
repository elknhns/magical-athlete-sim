package engine

import "slices"

// ---- Snake draft ----

// deal puts the next racers on the table: PicksPerDeal for every player.
func (s *State) deal() {
	n := PicksPerDeal * len(s.Players)
	d := &s.Draft
	d.Deals = append(d.Deals, slices.Clone(d.Deck[:n]))
	d.Pool, d.Deck = slices.Clone(d.Deck[:n]), d.Deck[n:]
}

// Drafter is the player whose draft pick it is, or "" outside the draft.
func (s *State) Drafter() string {
	if s.Phase != PhaseDraft {
		return ""
	}
	return s.Draft.Order[s.Draft.Pick]
}

// DraftPick takes racerID from the pool for the player on the clock.
func (s *State) DraftPick(playerID, racerID string) ([]Event, error) {
	if s.Phase != PhaseDraft {
		return nil, ErrWrongPhase
	}
	if s.Drafter() != playerID {
		return nil, ErrNotYourTurn
	}
	i := indexOf(s.Draft.Pool, racerID)
	if i < 0 {
		return nil, ErrRacerTaken
	}
	return s.draft(playerID, i, false), nil
}

// AutoDraft picks a random available racer for the player on the clock.
func (s *State) AutoDraft() ([]Event, error) {
	if s.Phase != PhaseDraft {
		return nil, ErrWrongPhase
	}
	id := s.randomOf(s.Draft.Pool)
	return s.draft(s.Drafter(), indexOf(s.Draft.Pool, id), true), nil
}

func (s *State) draft(playerID string, poolIndex int, auto bool) []Event {
	racerID := s.Draft.Pool[poolIndex]
	s.Draft.Pool = append(s.Draft.Pool[:poolIndex:poolIndex], s.Draft.Pool[poolIndex+1:]...)
	p := s.player(playerID)
	p.Racers = append(p.Racers, racerID)
	if auto {
		s.Draft.Autos = append(s.Draft.Autos, s.Draft.Pick)
	}
	s.Draft.Pick++
	events := []Event{{Type: EvDrafted, PlayerID: playerID, RacerID: racerID, Auto: auto}}
	switch {
	case s.Draft.Pick == len(s.Draft.Order):
		events = append(events, Event{Type: EvDraftEnded})
		events = append(events, s.startPicking(1)...)
	case len(s.Draft.Pool) == 0:
		s.deal()
		events = append(events, Event{Type: EvDealt})
	case len(s.Draft.Pool) == 1: // no choice left, so it is taken for them
		events = append(events, s.draft(s.Drafter(), 0, true)...)
	}
	return events
}

func indexOf(ids []string, id string) int {
	for i, x := range ids {
		if x == id {
			return i
		}
	}
	return -1
}

// ---- Secret pick ----

// startPicking opens the secret pick for race number. A player with only
// one racer left has no choice, so it is locked in for them.
func (s *State) startPicking(number int) []Event {
	s.Phase = PhaseSecretPick
	s.Race = Race{Number: number, Board: s.drawBoard(number)}
	s.Picks = []Pick{}
	events := []Event{{Type: EvPickStarted, Race: number, Board: s.Race.Board}}
	for _, p := range s.Players {
		if left := p.unused(); len(left) == 1 {
			s.Picks = append(s.Picks, Pick{PlayerID: p.ID, RacerID: left[0]})
			events = append(events, Event{Type: EvPicked, PlayerID: p.ID, Auto: true})
		}
	}
	return append(events, s.revealIfReady()...)
}

// PickOf returns the racer playerID has locked in for the upcoming race.
func (s *State) PickOf(playerID string) (string, bool) {
	for _, p := range s.Picks {
		if p.PlayerID == playerID {
			return p.RacerID, true
		}
	}
	return "", false
}

// SecretPick locks in one of the player's unused racers for the next race.
func (s *State) SecretPick(playerID, racerID string) ([]Event, error) {
	if s.Phase != PhaseSecretPick {
		return nil, ErrWrongPhase
	}
	p := s.player(playerID)
	if p == nil || !p.hasUnused(racerID) {
		return nil, ErrNotYourRacer
	}
	if _, done := s.PickOf(playerID); done {
		return nil, ErrAlreadyPicked
	}
	s.Picks = append(s.Picks, Pick{PlayerID: playerID, RacerID: racerID})
	events := []Event{{Type: EvPicked, PlayerID: playerID}}
	return append(events, s.revealIfReady()...), nil
}

// AutoPick locks in a random unused racer for everyone who hasn't picked.
func (s *State) AutoPick() ([]Event, error) {
	if s.Phase != PhaseSecretPick {
		return nil, ErrWrongPhase
	}
	var events []Event
	for _, id := range s.WaitingOn() {
		p := s.player(id)
		s.Picks = append(s.Picks, Pick{PlayerID: id, RacerID: s.randomOf(p.unused())})
		events = append(events, Event{Type: EvPicked, PlayerID: id, Auto: true})
	}
	return append(events, s.revealIfReady()...), nil
}

// revealIfReady shows every pick at once when the last player locks in,
// then starts the race.
func (s *State) revealIfReady() []Event {
	if len(s.Picks) < len(s.Players) {
		return nil
	}
	revealed := make([]Pick, 0, len(s.Players))
	for _, p := range s.Players {
		racer, _ := s.PickOf(p.ID)
		revealed = append(revealed, Pick{PlayerID: p.ID, RacerID: racer})
		pl := s.player(p.ID)
		pl.Used = append(pl.Used, racer)
	}
	number := s.Race.Number
	events := []Event{{Type: EvRevealed, Race: number, Picks: revealed}}
	return append(events, s.startRace(number)...)
}

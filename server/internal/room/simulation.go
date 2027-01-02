package room

import (
	"strconv"
	"time"

	"github.com/mythmarathon/content"
	"github.com/mythmarathon/server/internal/engine"
)

// A simulation is a room with a bot in every seat and racers that somebody
// chose for each of them. Whoever made it watches, like anyone with the code.
// It stands still while nobody does, and isn't kept over a restart.

// simulationRest is how long the results of a race stay up, once shown.
const simulationRest = 12 * time.Second

// Simulate makes a room where bots race these teams, and returns its code. The
// match starts once somebody watches.
func (m *Manager) Simulate(teams [][]string, set engine.Settings) (string, error) {
	// The teams are there already, so nothing is dealt from any pack.
	set.Packs, set.Dealt = []content.Pack{}, false
	if err := set.Check(); err != nil {
		return "", err
	}
	if err := engine.CheckTeams(teams); err != nil {
		return "", err
	}
	r, err := m.open()
	if err != nil {
		return "", err
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	r.settings, r.teams, r.startOnArrival = set, teams, true
	for i := range teams {
		r.players = append(r.players, &player{id: randomHex(8), token: randomHex(24), name: "Team " + strconv.Itoa(i+1), bot: true})
	}
	r.hostID = r.players[0].id
	return r.code, nil
}

// pausedLocked: a simulation that nobody is watching.
func (r *Room) pausedLocked() bool { return r.teams != nil && len(r.watchers) == 0 }

// watchSimulationLocked starts, pauses or resumes a simulation when somebody
// comes to watch or the last one leaves.
func (r *Room) watchSimulationLocked() {
	if r.teams == nil {
		return
	}
	r.lastSeen = time.Now()
	switch {
	case r.startOnArrival:
		r.startOnArrival = false
		_ = r.startLocked() // checked when it was made
	case r.pausedLocked() != (r.timer == nil):
		r.scheduleLocked()
	}
}

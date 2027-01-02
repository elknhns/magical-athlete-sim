package room

import (
	"time"

	"github.com/mythmarathon/server/internal/engine"
)

// Bots are seats the server plays. The host adds them in the lobby (and
// removes them with kick); during a match each bot moves on its own short
// timer, so a game against bots feels like playing quick humans.

var botNames = []string{"Cog", "Gizmo", "Sprocket", "Rivet", "Widget", "Bolt", "Dynamo", "Pixel"}

// botNameLocked picks a bot name not already used in the room.
func (r *Room) botNameLocked() string {
	for _, n := range botNames {
		if r.uniqueName(n) == n {
			return n
		}
	}
	return r.uniqueName(botNames[0])
}

func (r *Room) addBotLocked() {
	r.players = append(r.players, &player{id: randomHex(8), token: randomHex(24), name: r.botNameLocked(), bot: true})
}

// againstBots fills n seats with bots and starts the match as soon as the
// host is there to draft.
func (r *Room) againstBots(n int) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for range min(n, MaxPlayers-len(r.players)) {
		r.addBotLocked()
	}
	r.startOnArrival = true
}

func (r *Room) hasHumansLocked() bool {
	for _, p := range r.players {
		if !p.bot {
			return true
		}
	}
	return false
}

func (r *Room) stopBotLocked() {
	r.botGen++
	if r.botTimer != nil {
		r.botTimer.Stop()
		r.botTimer = nil
	}
}

// scheduleBotLocked arms a move for the first bot the game is waiting on.
func (r *Room) scheduleBotLocked() {
	r.stopBotLocked()
	if r.match == nil || r.closed || r.cfg.BotDelay <= 0 {
		return
	}
	var botID string
	for _, id := range r.match.WaitingOn() {
		if p := r.playerLocked(id); p != nil && p.bot {
			botID = id
			break
		}
	}
	if botID == "" {
		return
	}
	d := r.cfg.BotDelay + r.untilShownLocked()
	if left := time.Until(r.graceUntil); left > 0 {
		d = max(d, left) // after a restart, let the humans reconnect first
	}
	gen := r.botGen
	r.botTimer = time.AfterFunc(d, func() {
		r.mu.Lock()
		defer r.mu.Unlock()
		if gen != r.botGen || r.closed || r.match == nil {
			return
		}
		events, err := r.match.BotThink(botID)
		if err != nil {
			return
		}
		r.showLocked(events)
		// Like a human's secret pick, a bot's pick keeps everyone else's
		// deadline; any other move starts a fresh timer.
		if r.match.Phase == engine.PhaseSecretPick {
			r.scheduleBotLocked()
		} else {
			r.scheduleLocked()
		}
		r.broadcastLocked(events)
	})
}

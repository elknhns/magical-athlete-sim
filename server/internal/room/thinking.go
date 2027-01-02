package room

import (
	"sync"
	"time"

	"github.com/mythmarathon/server/internal/engine"
)

// Thinking bots take far more computing than everything else here. The server
// runs on a small share of a processor and is slowed down once it uses more,
// in every room at once, so the rooms have a budget for it together. When that
// runs out, bots go by their rules of thumb for a while, which costs nothing.
const (
	// thinkingShare is how much of the time bots may think in the long run.
	// Fly gives a shared processor 6.25% (docs: machines/cpu-performance).
	thinkingShare = 0.03
	// thinkingSaved is how much time can be saved up while nobody thinks.
	thinkingSaved = 2 * time.Second
)

type budget struct {
	mu   sync.Mutex
	left time.Duration
	at   time.Time // when left was last brought up to date
}

func newBudget(now time.Time) *budget { return &budget{left: thinkingSaved, at: now} }

// allows says whether there is time left to think.
func (b *budget) allows(now time.Time) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	if d := now.Sub(b.at); d > 0 {
		b.left = min(thinkingSaved, b.left+time.Duration(thinkingShare*float64(d)))
		b.at = now
	}
	return b.left > 0
}

func (b *budget) spend(d time.Duration) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.left -= d
}

// botMoveLocked makes a bot's move, thought through if there is time for it.
func (r *Room) botMoveLocked(botID string) ([]engine.Event, error) {
	from := time.Now()
	if !r.cfg.thinking.allows(from) {
		return r.match.BotAct(botID)
	}
	events, err := r.match.BotThink(botID)
	r.cfg.thinking.spend(time.Since(from))
	return events, err
}

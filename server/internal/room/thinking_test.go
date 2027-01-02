package room

import (
	"testing"
	"time"
)

func TestBotsThinkWithinABudget(t *testing.T) {
	now := time.Now()
	b := newBudget(now)
	b.spend(thinkingSaved + 30*time.Millisecond)
	if b.allows(now) {
		t.Fatal("it is used up")
	}
	if b.allows(now.Add(900 * time.Millisecond)) {
		t.Fatal("27 ms are back, and 30 were borrowed")
	}
	if !b.allows(now.Add(1100 * time.Millisecond)) {
		t.Fatal("33 ms are back")
	}
	// A quiet day saves up no more than the most.
	day := now.Add(24 * time.Hour)
	b.allows(day)
	b.spend(thinkingSaved)
	if b.allows(day) {
		t.Fatal("more than the most was saved up")
	}
}

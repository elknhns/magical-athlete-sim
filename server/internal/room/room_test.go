package room

import (
	"sync"
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/protocol"
)

type fakeConn struct {
	mu     sync.Mutex
	msgs   []protocol.ServerMessage
	closed string
}

func (c *fakeConn) Send(m protocol.ServerMessage) {
	c.mu.Lock()
	c.msgs = append(c.msgs, m)
	c.mu.Unlock()
}
func (c *fakeConn) Close(reason string) { c.mu.Lock(); c.closed = reason; c.mu.Unlock() }

func (c *fakeConn) last() protocol.ServerMessage {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.msgs[len(c.msgs)-1]
}

func (c *fakeConn) lastState(t *testing.T) *protocol.RoomView {
	t.Helper()
	c.mu.Lock()
	defer c.mu.Unlock()
	for i := len(c.msgs) - 1; i >= 0; i-- {
		if c.msgs[i].Type == protocol.MsgState {
			return c.msgs[i].Room
		}
	}
	t.Fatal("no state message received")
	return nil
}

func newTestManager() *Manager {
	return NewManager(testCfg(time.Hour, time.Hour))
}

func TestCreateJoinAndBroadcast(t *testing.T) {
	m := newTestManager()
	host, err := m.Create("Alice")
	if err != nil {
		t.Fatal(err)
	}
	if len(host.Code) != 4 {
		t.Fatalf("code %q should be 4 chars", host.Code)
	}
	r, _ := m.Get(host.Code)
	hc := &fakeConn{}
	if _, _, err := r.Attach(host.Token, hc); err != nil {
		t.Fatal(err)
	}

	// Codes are case-insensitive for joiners.
	guest, err := m.Join(" "+toLower(host.Code)+" ", "Bob")
	if err != nil {
		t.Fatal(err)
	}
	v := hc.lastState(t)
	if len(v.Players) != 2 || v.HostID != host.PlayerID || v.YouID != host.PlayerID {
		t.Fatalf("unexpected view: %+v", v)
	}
	if v.Players[1].ID != guest.PlayerID || v.Players[1].Connected {
		t.Fatalf("guest should be listed but not yet connected: %+v", v.Players[1])
	}
}

func toLower(s string) string {
	b := []byte(s)
	for i, c := range b {
		if c >= 'A' && c <= 'Z' {
			b[i] = c + 32
		}
	}
	return string(b)
}

func TestNameValidationAndDedup(t *testing.T) {
	m := newTestManager()
	if _, err := m.Create("   "); err != ErrBadName {
		t.Fatalf("blank name: got %v", err)
	}
	if _, err := m.Create("ThisNameIsWayTooLongForTheGame"); err != ErrBadName {
		t.Fatalf("long name: got %v", err)
	}
	host, _ := m.Create("  Zeus   the   Great ")
	m.Join(host.Code, "zeus the great")
	r, _ := m.Get(host.Code)
	c := &fakeConn{}
	r.Attach(host.Token, c)
	v := c.lastState(t)
	if v.Players[0].Name != "Zeus the Great" || v.Players[1].Name != "zeus the great 2" {
		t.Fatalf("names: %q, %q", v.Players[0].Name, v.Players[1].Name)
	}
}

func TestRoomFullAndUnknownCode(t *testing.T) {
	m := newTestManager()
	host, _ := m.Create("P1")
	for i := 2; i <= MaxPlayers; i++ {
		if _, err := m.Join(host.Code, "P"); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := m.Join(host.Code, "Late"); err != ErrRoomFull {
		t.Fatalf("got %v, want ErrRoomFull", err)
	}
	if _, err := m.Join("ZZZZ", "X"); err != ErrRoomNotFound {
		t.Fatalf("got %v, want ErrRoomNotFound", err)
	}
}

func TestStartRules(t *testing.T) {
	m := newTestManager()
	host, _ := m.Create("Host")
	r, _ := m.Get(host.Code)
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != ErrNotEnough {
		t.Fatalf("solo start: got %v", err)
	}
	guest, _ := m.Join(host.Code, "Guest")
	if err := r.Handle(guest.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != ErrNotHost {
		t.Fatalf("guest start: got %v", err)
	}
	start := func() error { return r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}) }
	if err := start(); err != ErrNotReady {
		t.Fatalf("start before the guest is ready: got %v", err)
	}
	ready(t, r, guest)
	if err := start(); err != ErrNotReady {
		t.Fatalf("ready, but not there: got %v", err)
	}
	_, detach, _ := r.Attach(guest.Token, &fakeConn{})
	detach()
	if err := start(); err != ErrNotReady {
		t.Fatalf("ready, then gone: got %v", err)
	}
	r.Attach(guest.Token, &fakeConn{})
	r.Handle(guest.PlayerID, protocol.ClientMessage{Type: protocol.MsgReady})
	if err := start(); err != ErrNotReady {
		t.Fatalf("not ready after all: got %v", err)
	}
	ready(t, r, guest)
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart}); err != nil {
		t.Fatal(err)
	}
	if r.Summary().Phase != protocol.PhaseDraft {
		t.Fatal("phase should be draft after start")
	}
	if _, err := m.Join(host.Code, "Late"); err != ErrStarted {
		t.Fatalf("join after start: got %v", err)
	}
}

func TestKick(t *testing.T) {
	m := newTestManager()
	host, _ := m.Create("Host")
	guest, _ := m.Join(host.Code, "Guest")
	r, _ := m.Get(host.Code)
	gc := &fakeConn{}
	r.Attach(guest.Token, gc)

	if err := r.Handle(guest.PlayerID, protocol.ClientMessage{Type: protocol.MsgKick, PlayerID: host.PlayerID}); err != ErrNotHost {
		t.Fatalf("guest kick: got %v", err)
	}
	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgKick, PlayerID: guest.PlayerID}); err != nil {
		t.Fatal(err)
	}
	if gc.last().Type != protocol.MsgKicked || gc.closed != "kicked" {
		t.Fatalf("guest should be told and disconnected, got %+v / %q", gc.last(), gc.closed)
	}
	if _, _, err := r.Attach(guest.Token, &fakeConn{}); err != ErrBadToken {
		t.Fatalf("kicked token must not reattach, got %v", err)
	}
}

func TestHostLeavesHandsOverToConnectedPlayer(t *testing.T) {
	m := newTestManager()
	host, _ := m.Create("Host")
	offline, _ := m.Join(host.Code, "Offline")
	online, _ := m.Join(host.Code, "Online")
	r, _ := m.Get(host.Code)
	r.Attach(host.Token, &fakeConn{})
	oc := &fakeConn{}
	r.Attach(online.Token, oc)

	if err := r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgLeave}); err != nil {
		t.Fatal(err)
	}
	v := oc.lastState(t)
	if v.HostID != online.PlayerID {
		t.Fatalf("host should pass to the connected player %s, got %s (offline=%s)", online.PlayerID, v.HostID, offline.PlayerID)
	}
}

func TestReconnectKeepsSeatAndReplacesOldTab(t *testing.T) {
	m := newTestManager()
	host, _ := m.Create("Host")
	r, _ := m.Get(host.Code)
	first := &fakeConn{}
	_, detachFirst, _ := r.Attach(host.Token, first)
	second := &fakeConn{}
	if _, _, err := r.Attach(host.Token, second); err != nil {
		t.Fatal(err)
	}
	if first.closed != "replaced" {
		t.Fatalf("old tab should be closed, got %q", first.closed)
	}
	// The stale connection detaching must not mark the seat offline.
	detachFirst()
	if v := second.lastState(t); !v.Players[0].Connected {
		t.Fatal("seat should still be connected via the new tab")
	}
}

func TestLobbySeatReleasedAfterGrace(t *testing.T) {
	m := NewManager(testCfg(30*time.Millisecond, time.Hour))
	host, _ := m.Create("Host")
	guest, _ := m.Join(host.Code, "Guest")
	r, _ := m.Get(host.Code)
	hc := &fakeConn{}
	r.Attach(host.Token, hc)
	_, detach, _ := r.Attach(guest.Token, &fakeConn{})
	detach() // guest's wifi drops

	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if len(hc.lastState(t).Players) == 1 {
			return
		}
		time.Sleep(5 * time.Millisecond)
	}
	t.Fatal("disconnected guest should lose the lobby seat after the grace period")
}

func TestReconnectWithinGraceKeepsSeat(t *testing.T) {
	m := NewManager(testCfg(50*time.Millisecond, time.Hour))
	host, _ := m.Create("Host")
	r, _ := m.Get(host.Code)
	_, detach, _ := r.Attach(host.Token, &fakeConn{})
	detach()
	c := &fakeConn{}
	if _, _, err := r.Attach(host.Token, c); err != nil {
		t.Fatal(err)
	}
	time.Sleep(100 * time.Millisecond)
	if v := c.lastState(t); len(v.Players) != 1 || !v.Players[0].Connected {
		t.Fatalf("seat should survive a quick reconnect: %+v", v)
	}
}

func TestLastPlayerLeavingClosesRoom(t *testing.T) {
	m := newTestManager()
	host, _ := m.Create("Host")
	r, _ := m.Get(host.Code)
	r.Handle(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgLeave})
	deadline := time.Now().Add(time.Second)
	for m.Count() != 0 && time.Now().Before(deadline) {
		time.Sleep(5 * time.Millisecond)
	}
	if _, err := m.Get(host.Code); err != ErrRoomNotFound {
		t.Fatalf("room should be gone, got %v", err)
	}
}

func TestJanitorRemovesIdleRooms(t *testing.T) {
	m := NewManager(testCfg(0, time.Minute))
	host, _ := m.Create("Host")
	m.sweep(time.Now())
	if m.Count() != 1 {
		t.Fatal("fresh room must survive a sweep")
	}
	m.sweep(time.Now().Add(2 * time.Minute))
	if _, err := m.Get(host.Code); err != ErrRoomNotFound {
		t.Fatal("idle room should be swept")
	}
}

func testCfg(lobbyGrace, idleTTL time.Duration) Config {
	c := DefaultConfig()
	c.LobbyGrace, c.IdleTTL = lobbyGrace, idleTTL
	c.StepTime = 0 // no clients to wait for
	return c
}

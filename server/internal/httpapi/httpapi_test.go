package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/mythmarathon/server/internal/protocol"
	"github.com/mythmarathon/server/internal/room"
)

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	cfg := room.DefaultConfig()
	cfg.LobbyGrace = time.Hour
	m := room.NewManager(cfg)
	s := New(m, []string{"http://localhost:3000"}, slog.New(slog.NewTextHandler(io.Discard, nil)))
	ts := httptest.NewServer(s.Handler())
	t.Cleanup(ts.Close)
	return ts
}

func post(t *testing.T, url, body string) (*http.Response, []byte) {
	t.Helper()
	res, err := http.Post(url, "application/json", bytes.NewBufferString(body))
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	return res, b
}

func seat(t *testing.T, b []byte) protocol.SeatResponse {
	t.Helper()
	var s protocol.SeatResponse
	if err := json.Unmarshal(b, &s); err != nil {
		t.Fatal(err)
	}
	return s
}

func dial(t *testing.T, ts *httptest.Server, s protocol.SeatResponse) *websocket.Conn {
	t.Helper()
	url := "ws" + strings.TrimPrefix(ts.URL, "http") + "/ws?code=" + s.Code + "&token=" + s.Token
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	c, _, err := websocket.Dial(ctx, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.CloseNow() })
	return c
}

// readUntil reads messages until pred matches or the timeout hits.
func readUntil(t *testing.T, c *websocket.Conn, pred func(protocol.ServerMessage) bool) protocol.ServerMessage {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	for {
		var m protocol.ServerMessage
		if err := wsjson.Read(ctx, c, &m); err != nil {
			t.Fatalf("waiting for message: %v", err)
		}
		if pred(m) {
			return m
		}
	}
}

func TestLobbyOverWebSocket(t *testing.T) {
	ts := newTestServer(t)

	res, b := post(t, ts.URL+"/api/rooms", `{"name":"Medusa"}`)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("create: %d %s", res.StatusCode, b)
	}
	host := seat(t, b)
	hc := dial(t, ts, host)
	readUntil(t, hc, func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgState })

	res, b = post(t, ts.URL+"/api/rooms/"+strings.ToLower(host.Code)+"/join", `{"name":"Kraken"}`)
	if res.StatusCode != http.StatusOK {
		t.Fatalf("join: %d %s", res.StatusCode, b)
	}
	guest := seat(t, b)
	gc := dial(t, ts, guest)

	// Host sees the guest come online.
	readUntil(t, hc, func(m protocol.ServerMessage) bool {
		return m.Type == protocol.MsgState && len(m.Room.Players) == 2 && m.Room.Players[1].Connected
	})

	// A guest can't start; the error goes only to the guest.
	wsjson.Write(context.Background(), gc, protocol.ClientMessage{Type: protocol.MsgStart})
	readUntil(t, gc, func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgError })

	// The guest is ready and the host starts; both move to the draft phase.
	wsjson.Write(context.Background(), gc, protocol.ClientMessage{Type: protocol.MsgReady, Ready: true})
	readUntil(t, hc, func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgState && m.Room.Players[1].Ready })
	wsjson.Write(context.Background(), hc, protocol.ClientMessage{Type: protocol.MsgStart})
	for _, c := range []*websocket.Conn{hc, gc} {
		readUntil(t, c, func(m protocol.ServerMessage) bool {
			return m.Type == protocol.MsgState && m.Room.Phase == protocol.PhaseDraft
		})
	}
}

func TestReconnectAfterDrop(t *testing.T) {
	ts := newTestServer(t)
	_, b := post(t, ts.URL+"/api/rooms", `{"name":"Hare"}`)
	host := seat(t, b)
	_, b = post(t, ts.URL+"/api/rooms/"+host.Code+"/join", `{"name":"Tortoise"}`)
	guest := seat(t, b)

	hc := dial(t, ts, host)
	gc := dial(t, ts, guest)
	readUntil(t, hc, func(m protocol.ServerMessage) bool {
		return m.Type == protocol.MsgState && len(m.Room.Players) == 2 && m.Room.Players[1].Connected
	})

	gc.CloseNow()
	readUntil(t, hc, func(m protocol.ServerMessage) bool {
		return m.Type == protocol.MsgState && !m.Room.Players[1].Connected
	})

	gc2 := dial(t, ts, guest)
	m := readUntil(t, gc2, func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgState })
	if m.Room.YouID != guest.PlayerID {
		t.Fatalf("reconnected as %s, want %s", m.Room.YouID, guest.PlayerID)
	}
	readUntil(t, hc, func(m protocol.ServerMessage) bool {
		return m.Type == protocol.MsgState && m.Room.Players[1].Connected
	})
}

func TestBadTokenIsRejected(t *testing.T) {
	ts := newTestServer(t)
	_, b := post(t, ts.URL+"/api/rooms", `{"name":"Hare"}`)
	host := seat(t, b)
	c := dial(t, ts, protocol.SeatResponse{Code: host.Code, Token: "nope"})
	m := readUntil(t, c, func(protocol.ServerMessage) bool { return true })
	if m.Type != protocol.MsgClosed {
		t.Fatalf("got %+v", m)
	}
}

func TestErrorsAndCORS(t *testing.T) {
	ts := newTestServer(t)

	res, b := post(t, ts.URL+"/api/rooms/ZZZZ/join", `{"name":"X"}`)
	if res.StatusCode != http.StatusNotFound || !strings.Contains(string(b), "room_not_found") {
		t.Fatalf("unknown room: %d %s", res.StatusCode, b)
	}
	res, b = post(t, ts.URL+"/api/rooms", `{"name":""}`)
	if res.StatusCode != http.StatusBadRequest || !strings.Contains(string(b), "bad_name") {
		t.Fatalf("bad name: %d %s", res.StatusCode, b)
	}

	req, _ := http.NewRequest(http.MethodOptions, ts.URL+"/api/rooms", nil)
	req.Header.Set("Origin", "http://localhost:3000")
	res, _ = http.DefaultClient.Do(req)
	if res.Header.Get("Access-Control-Allow-Origin") != "http://localhost:3000" {
		t.Fatal("allowed origin should get CORS headers")
	}
	req.Header.Set("Origin", "http://evil.example")
	res, _ = http.DefaultClient.Do(req)
	if res.Header.Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("other origins must not get CORS headers")
	}
}

func TestSimulate(t *testing.T) {
	ts := newTestServer(t)
	settings := `"settings":{"boardMode":"one","boards":["meadow-run"],"packs":[]}`
	res, b := post(t, ts.URL+"/api/simulations", `{"teams":[["hare","tortoise","medusa","loki"],["icarus","kancil","fenrir","ahab"]],`+settings+`}`)
	var made protocol.SimulationResponse
	if err := json.Unmarshal(b, &made); err != nil || res.StatusCode != http.StatusCreated || len(made.Code) != 4 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	if res, b := post(t, ts.URL+"/api/simulations", `{"teams":[["hare"]],`+settings+`}`); res.StatusCode != http.StatusBadRequest {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
}

func TestWatchOverWebSocket(t *testing.T) {
	ts := newTestServer(t)
	_, b := post(t, ts.URL+"/api/rooms", `{"name":"Alice"}`)
	s := seat(t, b)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	c, _, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(ts.URL, "http")+"/ws?code="+s.Code+"&watch=1", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer c.CloseNow()
	m := readUntil(t, c, func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgState })
	if m.Room.YouID != "" || len(m.Room.Players) != 1 {
		t.Fatalf("got %+v", m.Room)
	}
	// Whatever a spectator sends is refused.
	if err := wsjson.Write(ctx, c, protocol.ClientMessage{Type: protocol.MsgAddBot}); err != nil {
		t.Fatal(err)
	}
	readUntil(t, c, func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgError })
}

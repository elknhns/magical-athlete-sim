package httpapi

import (
	"context"
	"testing"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
)

func TestRollOverWebSocket(t *testing.T) {
	ts := newTestServer(t)
	_, b := post(t, ts.URL+"/api/rooms", `{"name":"Medusa"}`)
	host := seat(t, b)
	_, b = post(t, ts.URL+"/api/rooms/"+host.Code+"/join", `{"name":"Kraken"}`)
	guest := seat(t, b)
	conns := map[string]*websocket.Conn{host.PlayerID: dial(t, ts, host), guest.PlayerID: dial(t, ts, guest)}

	wsjson.Write(context.Background(), conns[host.PlayerID], protocol.ClientMessage{Type: protocol.MsgStart})
	start := readUntil(t, conns[guest.PlayerID], func(m protocol.ServerMessage) bool {
		return m.Type == protocol.MsgState && m.Room.Match != nil
	})
	active := start.Room.Match.ActivePlayerID

	wsjson.Write(context.Background(), conns[active], protocol.ClientMessage{Type: protocol.MsgRoll})
	for _, c := range conns {
		m := readUntil(t, c, func(m protocol.ServerMessage) bool { return len(m.Events) > 0 && m.Events[0].Type == engine.EvRolled })
		moved := m.Events[1]
		if moved.Type != engine.EvMoved || moved.To != m.Events[0].Value {
			t.Fatalf("bad events %+v", m.Events)
		}
		if m.Room.Match.ActivePlayerID == active {
			t.Fatal("turn should have passed")
		}
	}
}

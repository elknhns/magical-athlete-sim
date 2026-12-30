package httpapi

import (
	"context"
	"slices"
	"testing"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
)

// nextChange reads until a state message caused by a game action.
func nextChange(t *testing.T, c *websocket.Conn) protocol.ServerMessage {
	return readUntil(t, c, func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgState && len(m.Events) > 0 })
}

func TestDraftPickAndRollOverWebSocket(t *testing.T) {
	ts := newTestServer(t)
	_, b := post(t, ts.URL+"/api/rooms", `{"name":"Medusa"}`)
	host := seat(t, b)
	_, b = post(t, ts.URL+"/api/rooms/"+host.Code+"/join", `{"name":"Kraken"}`)
	guest := seat(t, b)
	conns := map[string]*websocket.Conn{host.PlayerID: dial(t, ts, host), guest.PlayerID: dial(t, ts, guest)}
	ctx := context.Background()

	// A socket opens just before the server seats it in the room. Its first
	// state says it is seated; until then it would miss the start.
	isState := func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgState }
	for _, c := range conns {
		readUntil(t, c, isState)
	}

	send := func(who string, msg protocol.ClientMessage) map[string]protocol.ServerMessage {
		t.Helper()
		wsjson.Write(ctx, conns[who], msg)
		return map[string]protocol.ServerMessage{
			host.PlayerID:  nextChange(t, conns[host.PlayerID]),
			guest.PlayerID: nextChange(t, conns[guest.PlayerID]),
		}
	}

	wsjson.Write(ctx, conns[guest.PlayerID], protocol.ClientMessage{Type: protocol.MsgReady, Ready: true})
	readUntil(t, conns[host.PlayerID], func(m protocol.ServerMessage) bool { return m.Type == protocol.MsgState && m.Room.Players[1].Ready })
	views := send(host.PlayerID, protocol.ClientMessage{Type: protocol.MsgStart})
	for views[host.PlayerID].Room.Phase != protocol.PhaseRacing {
		m := views[host.PlayerID].Room.Match
		switch views[host.PlayerID].Room.Phase {
		case protocol.PhaseDraft:
			views = send(m.Draft.DrafterID, protocol.ClientMessage{Type: protocol.MsgDraftPick, RacerID: m.Draft.Pool[0]})
		case protocol.PhaseSecretPick:
			for _, p := range m.Players {
				if slices.Contains(m.Picked, p.ID) {
					continue
				}
				// The other player's view must never show this player's pick.
				views = send(p.ID, protocol.ClientMessage{Type: protocol.MsgSecretPick, RacerID: p.Racers[0]})
				for id, v := range views {
					if id != p.ID && v.Room.Match.YourPick != "" && v.Room.Phase == protocol.PhaseSecretPick {
						t.Fatal("pick leaked to another player")
					}
				}
				break
			}
		default:
			t.Fatalf("unexpected phase %s", views[host.PlayerID].Room.Phase)
		}
	}

	// Some racers are asked about their ability before they roll. Saying no
	// may be the roll itself, or change nothing but the question.
	for m := views[host.PlayerID].Room.Match; m.Decision != nil; m = views[host.PlayerID].Room.Match {
		wsjson.Write(ctx, conns[m.Decision.PlayerID], protocol.ClientMessage{Type: protocol.MsgDecide})
		for id, c := range conns {
			views[id] = readUntil(t, c, isState)
		}
		if len(views[host.PlayerID].Events) > 0 {
			return
		}
	}

	active := views[host.PlayerID].Room.Match.ActivePlayerID
	for _, m := range send(active, protocol.ClientMessage{Type: protocol.MsgRoll}) {
		// A roll, or the Tortoise's fixed move.
		if first := m.Events[0]; first.Type != engine.EvRolled && first.Type != engine.EvAbility {
			t.Fatalf("bad events %+v", m.Events)
		}
		// The turn passes unless an ability prompt (reroll, double) opened.
		if m.Room.Match.ActivePlayerID == active && m.Room.Match.Decision == nil {
			t.Fatal("turn should have passed")
		}
	}
}

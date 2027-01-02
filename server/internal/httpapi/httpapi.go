// Package httpapi exposes the REST endpoints and the WebSocket endpoint.
package httpapi

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/mythmarathon/server/internal/protocol"
	"github.com/mythmarathon/server/internal/room"
	"github.com/mythmarathon/server/internal/stats"
)

type Server struct {
	rooms          *room.Manager
	allowedOrigins []string // full origins, e.g. http://localhost:3000
	log            *slog.Logger
	pingEvery      time.Duration
	staticDir      string // exported web site to serve at /, if set
	matches        *stats.Log
	statsKey       string // opens GET /api/stats; empty turns it off
	creating       *limiter
	wishing        *limiter
}

func New(rooms *room.Manager, allowedOrigins []string, log *slog.Logger) *Server {
	return &Server{rooms: rooms, allowedOrigins: allowedOrigins, log: log, pingEvery: 20 * time.Second, creating: newLimiter(roomsPerWindow, window), wishing: newLimiter(wishesPerWindow, window)}
}

// ServeSite makes the server also host the exported web app from dir.
func (s *Server) ServeSite(dir string) *Server {
	s.staticDir = dir
	return s
}

// ShowStats lets whoever has the key read what the match log adds up to.
func (s *Server) ShowStats(matches *stats.Log, key string) *Server {
	s.matches, s.statsKey = matches, key
	return s
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "rooms": s.rooms.Count()})
	})
	mux.HandleFunc("POST /api/rooms", s.createRoom)
	mux.HandleFunc("GET /api/rooms/{code}", s.getRoom)
	mux.HandleFunc("POST /api/rooms/{code}/join", s.joinRoom)
	mux.HandleFunc("POST /api/simulations", s.simulate)
	mux.HandleFunc("POST /api/wishes", s.wish)
	mux.HandleFunc("GET /ws", s.websocket)
	if s.matches != nil && s.statsKey != "" {
		mux.HandleFunc("GET /api/stats", s.getStats)
	}
	if s.staticDir != "" {
		mux.Handle("GET /", staticSite(s.staticDir))
	}
	return s.cors(mux)
}

// cors allows the Next.js dev server (a different origin) to call the API.
// In production the Go server hosts the site too (one origin), so no headers are needed.
func (s *Server) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if origin := r.Header.Get("Origin"); origin != "" && slices.Contains(s.allowedOrigins, origin) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, err error) {
	status, code := http.StatusBadRequest, "bad_request"
	switch {
	case errors.Is(err, room.ErrRoomNotFound), errors.Is(err, room.ErrRoomClosed):
		status, code = http.StatusNotFound, "room_not_found"
	case errors.Is(err, room.ErrRoomFull):
		status, code = http.StatusConflict, "room_full"
	case errors.Is(err, room.ErrStarted):
		status, code = http.StatusConflict, "game_started"
	case errors.Is(err, room.ErrBusy):
		status, code = http.StatusServiceUnavailable, "server_busy"
	case errors.Is(err, errTooFast):
		status, code = http.StatusTooManyRequests, "too_many_rooms"
	case errors.Is(err, room.ErrBadName):
		code = "bad_name"
	}
	writeJSON(w, status, protocol.ErrorResponse{Error: err.Error(), Code: code})
}

func decode(r *http.Request, v any) error {
	r.Body = http.MaxBytesReader(nil, r.Body, 4<<10)
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		return errors.New("invalid JSON body")
	}
	return nil
}

func (s *Server) createRoom(w http.ResponseWriter, r *http.Request) {
	var req protocol.CreateRoomRequest
	if err := decode(r, &req); err != nil {
		writeError(w, err)
		return
	}
	if !s.creating.allow(clientOf(r), time.Now()) {
		writeError(w, errTooFast)
		return
	}
	seat, err := s.rooms.Create(req.Name)
	if err != nil {
		writeError(w, err)
		return
	}
	s.rooms.Recognise(seat, req.Visitor)
	if req.Bots > 0 {
		s.rooms.AgainstBots(seat, req.Bots)
	}
	s.log.Info("room created", "code", seat.Code)
	writeJSON(w, http.StatusCreated, seat)
}

func (s *Server) simulate(w http.ResponseWriter, r *http.Request) {
	var req protocol.SimulationRequest
	if err := decode(r, &req); err != nil {
		writeError(w, err)
		return
	}
	if !s.creating.allow(clientOf(r), time.Now()) {
		writeError(w, errTooFast)
		return
	}
	code, err := s.rooms.Simulate(req.Teams, req.Settings)
	if err != nil {
		writeError(w, err)
		return
	}
	s.log.Info("simulation created", "code", code)
	writeJSON(w, http.StatusCreated, protocol.SimulationResponse{Code: code})
}

// wish counts whether somebody wants a printed edition. Nothing says who it was.
func (s *Server) wish(w http.ResponseWriter, r *http.Request) {
	var req protocol.WishRequest
	if err := decode(r, &req); err != nil {
		writeError(w, err)
		return
	}
	if !s.wishing.allow(clientOf(r), time.Now()) {
		writeError(w, errTooFast)
		return
	}
	s.matches.Add(stats.Entry{Kind: stats.KindWish, Wants: req.Wants})
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) getRoom(w http.ResponseWriter, r *http.Request) {
	rm, err := s.rooms.Get(r.PathValue("code"))
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, rm.Summary())
}

func (s *Server) joinRoom(w http.ResponseWriter, r *http.Request) {
	var req protocol.JoinRoomRequest
	if err := decode(r, &req); err != nil {
		writeError(w, err)
		return
	}
	seat, err := s.rooms.Join(r.PathValue("code"), req.Name)
	if err != nil {
		writeError(w, err)
		return
	}
	s.rooms.Recognise(seat, req.Visitor)
	writeJSON(w, http.StatusOK, seat)
}

// getStats reports on the last ?days=, or on everything without it.
func (s *Server) getStats(w http.ResponseWriter, r *http.Request) {
	if subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")), []byte("Bearer "+s.statsKey)) != 1 {
		writeJSON(w, http.StatusUnauthorized, protocol.ErrorResponse{Error: "wrong key", Code: "wrong_key"})
		return
	}
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	report, err := s.matches.Report(max(0, days), time.Now())
	if err != nil {
		s.log.Error("reading match log failed", "err", err)
		writeJSON(w, http.StatusInternalServerError, protocol.ErrorResponse{Error: "the match log can't be read", Code: "internal"})
		return
	}
	writeJSON(w, http.StatusOK, report)
}

// wsConn adapts a websocket to room.Conn. Writes go through a buffered
// channel so a slow client never blocks the room.
type wsConn struct {
	out       chan protocol.ServerMessage
	closeOnce sync.Once
	done      chan struct{}
	reason    string
}

func (c *wsConn) Send(msg protocol.ServerMessage) {
	select {
	case <-c.done:
	case c.out <- msg:
	default:
		c.Close("client too slow")
	}
}

func (c *wsConn) Close(reason string) {
	c.closeOnce.Do(func() {
		c.reason = reason
		close(c.done)
	})
}

func originHosts(origins []string) []string {
	hosts := make([]string, 0, len(origins))
	for _, o := range origins {
		if u, err := url.Parse(o); err == nil && u.Host != "" {
			hosts = append(hosts, u.Host)
		}
	}
	return hosts
}

func (s *Server) websocket(w http.ResponseWriter, r *http.Request) {
	rm, err := s.rooms.Get(r.URL.Query().Get("code"))
	if err != nil {
		writeError(w, err)
		return
	}
	ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: originHosts(s.allowedOrigins)})
	if err != nil {
		return // Accept already wrote the response
	}
	ws.SetReadLimit(4 << 10)

	conn := &wsConn{out: make(chan protocol.ServerMessage, 32), done: make(chan struct{})}
	// Without a seat you can only watch: playerID stays empty.
	var playerID string
	var detach func()
	if r.URL.Query().Has("watch") {
		detach, err = rm.Watch(conn)
	} else {
		playerID, detach, err = rm.Attach(r.URL.Query().Get("token"), conn)
	}
	if err != nil {
		_ = wsjson.Write(r.Context(), ws, protocol.ServerMessage{Type: protocol.MsgClosed, Message: err.Error()})
		ws.Close(websocket.StatusPolicyViolation, err.Error())
		return
	}
	defer detach()

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	// Writer: drains the outbox, pings, and closes the socket when asked.
	go func() {
		defer cancel()
		ping := time.NewTicker(s.pingEvery)
		defer ping.Stop()
		for {
			select {
			case msg := <-conn.out:
				if err := writeWithTimeout(ctx, ws, msg); err != nil {
					return
				}
			case <-ping.C:
				pctx, pcancel := context.WithTimeout(ctx, 10*time.Second)
				err := ws.Ping(pctx)
				pcancel()
				if err != nil {
					return
				}
			case <-conn.done:
				// Flush anything queued before the close (e.g. "kicked").
				for {
					select {
					case msg := <-conn.out:
						_ = writeWithTimeout(ctx, ws, msg)
						continue
					default:
					}
					break
				}
				ws.Close(websocket.StatusNormalClosure, conn.reason)
				return
			case <-ctx.Done():
				return
			}
		}
	}()

	// Reader: one message at a time, errors go back to the sender only.
	for {
		var msg protocol.ClientMessage
		if err := wsjson.Read(ctx, ws, &msg); err != nil {
			conn.Close("read ended")
			return
		}
		if playerID == "" {
			conn.Send(protocol.ServerMessage{Type: protocol.MsgError, Message: "You're only watching."})
		} else if err := rm.Handle(playerID, msg); err != nil {
			conn.Send(protocol.ServerMessage{Type: protocol.MsgError, Message: err.Error()})
		}
	}
}

func writeWithTimeout(ctx context.Context, ws *websocket.Conn, msg protocol.ServerMessage) error {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	return wsjson.Write(ctx, ws, msg)
}

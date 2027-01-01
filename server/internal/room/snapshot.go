package room

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/mythmarathon/server/internal/engine"
)

// Rooms live in memory. So that a deploy or restart doesn't end every game,
// the manager writes all rooms to a file (on shutdown and periodically) and
// reads them back on start. Players' tabs reconnect on their own.

// snapshotVersion changes when a match can't be continued under new rules.
// Those rooms come back in their lobby, without the match.
//
//	2: the boards and the full roster; no older match can go on
//	3: the draft deals racers twice; matches past the draft can go on
//	4: three racers have other names, which old matches take over
const snapshotVersion = 4

// RestoreGrace is how long restored games wait before the server starts
// playing for players who haven't reconnected yet.
const RestoreGrace = 30 * time.Second

type snapshotFile struct {
	Version int            `json:"version"`
	SavedAt time.Time      `json:"savedAt"`
	Rooms   []roomSnapshot `json:"rooms"`
}

type roomSnapshot struct {
	Code     string           `json:"code"`
	HostID   string           `json:"hostId"`
	Players  []playerSnapshot `json:"players"`
	Settings *engine.Settings `json:"settings,omitempty"`
	Match    *engine.State    `json:"match,omitempty"`
	MatchID  string           `json:"matchId,omitempty"`
	LastSeen time.Time        `json:"lastSeen"`
}

type playerSnapshot struct {
	ID      string `json:"id"`
	Token   string `json:"token"`
	Name    string `json:"name"`
	Bot     bool   `json:"bot,omitempty"`
	Ready   bool   `json:"ready,omitempty"`
	Visitor string `json:"visitor,omitempty"`
}

func (r *Room) snapshot() (roomSnapshot, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed || !r.hasHumansLocked() {
		return roomSnapshot{}, false
	}
	settings := r.settings
	s := roomSnapshot{Code: r.code, HostID: r.hostID, Settings: &settings, Match: r.match, MatchID: r.matchID, LastSeen: r.lastSeen}
	for _, p := range r.players {
		s.Players = append(s.Players, playerSnapshot{ID: p.id, Token: p.token, Name: p.name, Bot: p.bot, Ready: p.ready, Visitor: p.visitor})
	}
	return s, true
}

// SaveTo writes every open room to path atomically.
func (m *Manager) SaveTo(path string) (int, error) {
	m.saveMu.Lock()
	defer m.saveMu.Unlock()
	m.mu.Lock()
	if m.suspended {
		m.mu.Unlock()
		return 0, nil
	}
	rooms := make([]*Room, 0, len(m.rooms))
	for _, r := range m.rooms {
		rooms = append(rooms, r)
	}
	m.mu.Unlock()

	file := snapshotFile{Version: snapshotVersion, SavedAt: time.Now(), Rooms: []roomSnapshot{}}
	for _, r := range rooms {
		if s, ok := r.snapshot(); ok {
			file.Rooms = append(file.Rooms, s)
		}
	}
	b, err := json.Marshal(file)
	if err != nil {
		return 0, err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		return 0, err
	}
	if err := os.Rename(tmp, path); err != nil {
		return 0, err
	}
	return len(file.Rooms), nil
}

// LoadFrom restores rooms saved by SaveTo. A missing file is not an error.
// Rooms idle for longer than IdleTTL are dropped.
func (m *Manager) LoadFrom(path string) (int, error) {
	b, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	var file snapshotFile
	if err := json.Unmarshal(b, &file); err != nil {
		return 0, err
	}
	if file.Version < 1 || file.Version > snapshotVersion {
		return 0, errors.New("snapshot from an incompatible version; skipped")
	}
	now := time.Now()
	n := 0
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, s := range file.Rooms {
		if len(s.Players) == 0 || now.Sub(s.LastSeen) > m.cfg.IdleTTL {
			continue
		}
		if _, taken := m.rooms[s.Code]; taken {
			continue
		}
		if file.Version < 2 || file.Version < 3 && s.Match != nil && s.Match.Phase == engine.PhaseDraft {
			s.Match = nil
		}
		if file.Version < 4 && s.Match != nil {
			if s.Match, err = renameRacers(s.Match); err != nil {
				return n, err
			}
		}
		r := newRoom(s.Code, m.cfg, m.remove)
		r.restore(s, now)
		m.rooms[s.Code] = r
		n++
	}
	return n, nil
}

// renameRacers gives a match from before version 4 the racers' new ids. They
// have the same abilities, so it can go on.
func renameRacers(m *engine.State) (*engine.State, error) {
	b, err := json.Marshal(m)
	if err != nil {
		return nil, err
	}
	names := strings.NewReplacer(`"hanuman"`, `"mooncow"`, `"garuda"`, `"malin"`, `"barong"`, `"ondel"`)
	renamed := &engine.State{}
	return renamed, json.Unmarshal([]byte(names.Replace(string(b))), renamed)
}

func (r *Room) restore(s roomSnapshot, now time.Time) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.hostID = s.HostID
	r.match, r.matchID = s.Match, s.MatchID
	if s.Settings != nil && s.Settings.Check() == nil {
		r.settings = *s.Settings
	}
	// Count the restart as activity so the janitor gives players time to return.
	r.lastSeen = now
	r.graceUntil = now.Add(RestoreGrace)
	for _, p := range s.Players {
		r.players = append(r.players, &player{id: p.ID, token: p.Token, name: p.Name, bot: p.Bot, ready: p.Ready, visitor: p.Visitor})
	}
	for _, p := range r.players {
		r.scheduleDropLocked(p)
	}
	r.scheduleLocked()
}

// suspend disconnects everyone without telling them the room closed, so
// their tabs keep trying to reconnect while the server restarts.
func (r *Room) suspend() {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.closed = true
	r.stopBotLocked()
	r.timerGen++
	if r.timer != nil {
		r.timer.Stop()
	}
	for _, p := range r.players {
		if p.dropTimer != nil {
			p.dropTimer.Stop()
		}
		if p.conn != nil {
			p.conn.Close("server restarting")
		}
	}
	for _, c := range r.watchers {
		c.Close("server restarting")
	}
}

// Suspend stops every room for a restart. Call SaveTo first.
func (m *Manager) Suspend() {
	m.stopJanitor()
	m.saveMu.Lock() // let an in-flight save finish first
	defer m.saveMu.Unlock()
	m.mu.Lock()
	m.suspended = true
	rooms := make([]*Room, 0, len(m.rooms))
	for _, r := range m.rooms {
		rooms = append(rooms, r)
	}
	m.rooms = map[string]*Room{}
	m.mu.Unlock()
	for _, r := range rooms {
		r.suspend()
	}
}

// SnapshotPath is where rooms are saved inside dataDir.
func SnapshotPath(dataDir string) string { return filepath.Join(dataDir, "rooms.json") }

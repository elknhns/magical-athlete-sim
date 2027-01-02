package httpapi

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/room"
	"github.com/mythmarathon/server/internal/stats"
)

func TestStatsNeedTheKey(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	matches := stats.Open(filepath.Join(t.TempDir(), "matches.jsonl"), log)
	matches.Add(stats.Entry{Kind: stats.KindStart, Seats: []stats.Seat{{Visitor: strings.Repeat("a", 32)}}})
	get := func(key, auth string) *httptest.ResponseRecorder {
		s := New(room.NewManager(room.DefaultConfig()), nil, log).ShowStats(matches, key)
		req := httptest.NewRequest("GET", "/api/stats?days=30", nil)
		if auth != "" {
			req.Header.Set("Authorization", auth)
		}
		w := httptest.NewRecorder()
		s.Handler().ServeHTTP(w, req)
		return w
	}
	for _, auth := range []string{"", "Bearer ", "Bearer wrong", "test-key"} {
		if w := get("test-key", auth); w.Code != http.StatusUnauthorized {
			t.Errorf("%q: status %d", auth, w.Code)
		}
	}
	if w := get("", "Bearer "); w.Code != http.StatusNotFound {
		t.Errorf("without a key set: status %d", w.Code)
	}
	w := get("test-key", "Bearer test-key")
	var r stats.Report
	if err := json.Unmarshal(w.Body.Bytes(), &r); err != nil || w.Code != http.StatusOK {
		t.Fatalf("status %d, %v", w.Code, err)
	}
	if r.Days != 30 || r.Players != 1 {
		t.Fatalf("report %+v", r)
	}
}

func TestWishesAreCounted(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	matches := stats.Open(filepath.Join(t.TempDir(), "matches.jsonl"), log)
	h := New(room.NewManager(room.DefaultConfig()), nil, log).ShowStats(matches, "").Handler()
	send := func(body string) int {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("POST", "/api/wishes", strings.NewReader(body)))
		return w.Code
	}
	for i := range wishesPerWindow {
		if code := send([]string{`{"wants":true}`, `{"wants":false}`, `{"wants":true}`}[i%3]); code != http.StatusNoContent {
			t.Fatalf("answer %d: status %d", i, code)
		}
	}
	if code := send(`{"wants":true}`); code != http.StatusTooManyRequests {
		t.Errorf("one too many: status %d", code)
	}
	r, err := matches.Report(0, time.Now())
	if err != nil || r.Wishes != (stats.Wishes{Yes: 7, No: 3}) {
		t.Errorf("%+v, %v", r.Wishes, err)
	}
}

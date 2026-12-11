package httpapi

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/mythmarathon/server/internal/room"
)

func TestServesExportedSite(t *testing.T) {
	dir := t.TempDir()
	write := func(name, body string) {
		p := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("index.html", "home")
	write("room.html", "room page")
	write("404.html", "not here")
	write("_next/static/app.js", "js")

	rooms := room.NewManager(room.DefaultConfig())
	t.Cleanup(rooms.Shutdown)
	ts := httptest.NewServer(New(rooms, nil, slog.New(slog.DiscardHandler)).ServeSite(dir).Handler())
	t.Cleanup(ts.Close)

	cases := []struct {
		path, body, cache string
		status            int
	}{
		{"/", "home", "no-cache", 200},
		{"/index.html", "home", "no-cache", 200},
		{"/room?code=ABCD", "room page", "no-cache", 200},
		{"/_next/static/app.js", "js", "immutable", 200},
		{"/nope", "not here", "no-cache", 404},
		{"/../etc/passwd", "not here", "no-cache", 404},
	}
	for _, c := range cases {
		res, err := http.Get(ts.URL + c.path)
		if err != nil {
			t.Fatal(err)
		}
		b, _ := io.ReadAll(res.Body)
		res.Body.Close()
		if res.StatusCode != c.status || string(b) != c.body || !strings.Contains(res.Header.Get("Cache-Control"), c.cache) {
			t.Errorf("%s: %d %q cache=%q", c.path, res.StatusCode, b, res.Header.Get("Cache-Control"))
		}
	}
	// The API still wins over the site.
	res, err := http.Get(ts.URL + "/healthz")
	if err != nil || res.StatusCode != 200 || !strings.HasPrefix(res.Header.Get("Content-Type"), "application/json") {
		t.Fatalf("healthz: %v %v", res.StatusCode, err)
	}
}

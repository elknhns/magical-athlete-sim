package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestLimiterCountsPerClientAndStartsOver(t *testing.T) {
	l, now := newLimiter(2, time.Minute), time.Now()
	for i, want := range []bool{true, true, false} {
		if got := l.allow("a", now); got != want {
			t.Fatalf("room %d: allowed %v", i+1, got)
		}
	}
	if !l.allow("b", now) {
		t.Fatal("another client pays for the first")
	}
	if !l.allow("a", now.Add(time.Minute)) {
		t.Fatal("still blocked after the window")
	}
}

func TestClientOf(t *testing.T) {
	for _, c := range []struct{ remote, header, want string }{
		{"10.0.0.1:5000", "", "10.0.0.1"},
		{"10.0.0.1:5000", "203.0.113.9", "203.0.113.9"},
		{"[2001:db8:1:2:3:4:5:6]:5000", "", "2001:db8:1:2::/64"},
		{"[::ffff:10.0.0.1]:5000", "", "10.0.0.1"},
	} {
		r := httptest.NewRequest("POST", "/api/rooms", nil)
		r.RemoteAddr = c.remote
		if c.header != "" {
			r.Header.Set("Fly-Client-IP", c.header)
		}
		if got := clientOf(r); got != c.want {
			t.Errorf("%s, %q: %s, want %s", c.remote, c.header, got, c.want)
		}
	}
}

func TestTooManyRoomsFromOneAddress(t *testing.T) {
	ts := newTestServer(t)
	for range roomsPerWindow {
		if res, body := post(t, ts.URL+"/api/rooms", `{"name":"Ann"}`); res.StatusCode != http.StatusCreated {
			t.Fatalf("%d %s", res.StatusCode, body)
		}
	}
	res, body := post(t, ts.URL+"/api/rooms", `{"name":"Ann"}`)
	if res.StatusCode != http.StatusTooManyRequests || !strings.Contains(string(body), "too_many_rooms") {
		t.Fatalf("%d %s", res.StatusCode, body)
	}
}

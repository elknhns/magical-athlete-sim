package httpapi

import (
	"errors"
	"net"
	"net/http"
	"net/netip"
	"sync"
	"time"
)

// How many rooms one address may open. Generous, as a whole school or
// everyone on one phone network can share an address.
const (
	roomsPerWindow = 30
	window         = 10 * time.Minute
	// wishesPerWindow is how many answers about a printed edition it may send.
	wishesPerWindow = 10
)

var errTooFast = errors.New("too much from your network, try again in a few minutes")

// limiter counts per client, and starts over every so often. Addresses are
// only ever in memory, and gone when the count starts over.
type limiter struct {
	max    int
	every  time.Duration
	mu     sync.Mutex
	since  time.Time
	counts map[string]int
}

func newLimiter(max int, every time.Duration) *limiter {
	return &limiter{max: max, every: every, counts: map[string]int{}}
}

func (l *limiter) allow(client string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if now.Sub(l.since) >= l.every {
		l.since = now
		clear(l.counts)
	}
	if l.counts[client] >= l.max {
		return false
	}
	l.counts[client]++
	return true
}

// clientOf is the address a request came from. Fly's proxy puts it in a
// header, and replaces one that the client sent itself. One household has a
// whole /64 of IPv6 addresses, so those count as one.
func clientOf(r *http.Request) string {
	host := r.Header.Get("Fly-Client-IP")
	if host == "" {
		host, _, _ = net.SplitHostPort(r.RemoteAddr)
	}
	ip, err := netip.ParseAddr(host)
	if err != nil {
		return host
	}
	if ip = ip.Unmap(); ip.Is6() {
		if p, err := ip.WithZone("").Prefix(64); err == nil {
			return p.String()
		}
	}
	return ip.String()
}

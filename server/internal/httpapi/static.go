package httpapi

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// staticSite serves the exported Next.js site from dir, so one server (and
// one origin) hosts both the game and its API in production.
//
// Next's static export writes /room as room.html, so a path without an
// extension falls back to <path>.html. Unknown paths get 404.html.
func staticSite(dir string) http.Handler {
	root := http.Dir(dir)
	files := http.FileServer(root)
	exists := func(name string) bool {
		info, err := os.Stat(filepath.Join(dir, filepath.FromSlash(name)))
		return err == nil && !info.IsDir()
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := path.Clean("/" + r.URL.Path)
		switch {
		case name == "/":
			name = "/index.html"
		case exists(name):
		case exists(name + ".html"):
			name += ".html"
		case exists(name + "/index.html"):
			name += "/index.html"
		default:
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-cache")
			w.WriteHeader(http.StatusNotFound)
			if b, err := os.ReadFile(filepath.Join(dir, "404.html")); err == nil {
				_, _ = w.Write(b)
			}
			return
		}
		// Hashed build assets never change; pages must be revalidated so a
		// deploy shows up right away.
		if strings.HasPrefix(name, "/_next/static/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		// Serve the resolved file directly; FileServer would redirect
		// /index.html to / and /room.html to /room.
		r2 := r.Clone(r.Context())
		r2.URL.Path = name
		if strings.HasSuffix(name, "/index.html") || strings.HasSuffix(name, ".html") {
			f, err := root.Open(name)
			if err != nil {
				http.NotFound(w, r)
				return
			}
			defer f.Close()
			info, err := f.Stat()
			if err != nil {
				http.NotFound(w, r)
				return
			}
			http.ServeContent(w, r, name, info.ModTime(), f)
			return
		}
		files.ServeHTTP(w, r2)
	})
}

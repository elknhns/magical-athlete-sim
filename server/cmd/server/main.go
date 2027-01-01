package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/mythmarathon/server/internal/httpapi"
	"github.com/mythmarathon/server/internal/room"
	"github.com/mythmarathon/server/internal/stats"
)

func env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	addr := ":" + env("PORT", "8080")
	origins := strings.Split(env("ALLOWED_ORIGINS", "http://localhost:3000"), ",")

	// STATIC_DIR: the exported web app, served at / (production).
	// DATA_DIR: where rooms are saved so they survive a restart, and the match log.
	// STATS_KEY: opens /stats, which adds that log up.
	staticDir, dataDir := os.Getenv("STATIC_DIR"), os.Getenv("DATA_DIR")

	cfg := room.DefaultConfig()
	if dataDir != "" {
		if err := os.MkdirAll(dataDir, 0o700); err != nil {
			log.Error("creating data dir failed", "err", err)
		}
		cfg.Log = stats.Open(stats.Path(dataDir), log)
	}
	rooms := room.NewManager(cfg)
	snapshot := ""
	if dataDir != "" {
		snapshot = room.SnapshotPath(dataDir)
		n, err := rooms.LoadFrom(snapshot)
		if err != nil {
			log.Error("restoring rooms failed", "err", err)
		}
		log.Info("rooms restored", "count", n, "file", snapshot)
		go saveEvery(rooms, snapshot, 30*time.Second, log)
	}
	go rooms.RunJanitor(time.Minute)

	srv := &http.Server{
		Addr:              addr,
		Handler:           httpapi.New(rooms, origins, log).ServeSite(staticDir).ShowStats(cfg.Log, os.Getenv("STATS_KEY")).Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Info("listening", "addr", addr, "allowedOrigins", origins)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("server failed", "err", err)
			os.Exit(1)
		}
	}()

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	<-ctx.Done()
	log.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if snapshot != "" {
		// Save first, then drop connections without "room closed", so
		// players' tabs reconnect to the restarted server.
		n, err := rooms.SaveTo(snapshot)
		if err != nil {
			log.Error("saving rooms failed", "err", err)
		}
		log.Info("rooms saved", "count", n)
		rooms.Suspend()
	} else {
		rooms.Shutdown()
	}
	_ = srv.Shutdown(shutdownCtx)
}

// saveEvery snapshots rooms periodically, so a crash loses little.
func saveEvery(rooms *room.Manager, path string, every time.Duration, log *slog.Logger) {
	t := time.NewTicker(every)
	defer t.Stop()
	for range t.C {
		if _, err := rooms.SaveTo(path); err != nil {
			log.Error("saving rooms failed", "err", err)
		}
	}
}

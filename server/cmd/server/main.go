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

	rooms := room.NewManager(room.DefaultConfig())
	go rooms.RunJanitor(time.Minute)

	srv := &http.Server{
		Addr:              addr,
		Handler:           httpapi.New(rooms, origins, log).Handler(),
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
	rooms.Shutdown()
	_ = srv.Shutdown(shutdownCtx)
}

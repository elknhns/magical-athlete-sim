# Myth Marathon

An online racing board game: draft creatures of myth, roll dice, and let their abilities wreck each other's races. See [PLAN.md](PLAN.md) for the full design.

**Status: milestone 2.** Rooms, joining by code, the lobby, reconnecting and full multi-race matches work. Racers are dealt at random for now; the snake draft (milestone 3) and racer abilities (milestone 4) come next.

## Run locally

You need Go 1.27+, Node 24 (`nvm use` picks it up from `.nvmrc`) and pnpm. The pnpm version is pinned in `web/package.json`; the easiest way to get it is Corepack, which ships with Node: run `corepack enable` once.

Terminal 1, the game server on :8080:

```bash
cd server && go run ./cmd/server
```

Terminal 2, the website on :3000:

```bash
cd web && pnpm install && pnpm dev
```

Open http://localhost:3000, host a race, then open the invite link in another browser or a private window to join as a second player.

Or run both in Docker:

```bash
docker compose up --build
```

## Tests

```bash
cd server && go test -race ./...
```

```bash
cd web && pnpm lint && pnpm exec tsc --noEmit && pnpm build
```

## Layout

| Path | What |
|---|---|
| `server/cmd/server` | Entry point: HTTP + WebSocket on `$PORT` (default 8080) |
| `server/internal/engine` | Rules engine: racer roster, dice, turns, scoring, match flow. Pure and seeded, no I/O |
| `server/internal/room` | Rooms, seats, host, kick/leave, reconnect grace, idle cleanup, turn timers |
| `server/internal/httpapi` | REST endpoints, WebSocket handler, CORS |
| `server/internal/protocol` | JSON message types (mirrored in `web/src/lib/protocol.ts`) |
| `web/src/app` | Next.js pages: `/` and `/room?code=ABCD` (static export) |
| `web/src/lib` | API client, WebSocket hook with auto-reconnect, guest seat storage |

## Server settings

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Listen port |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated browser origins allowed to call the API and open WebSockets |

The web app finds the server via `NEXT_PUBLIC_API_BASE`. If it's unset, a page on port 3000 uses port 8080 on the same host, and any other page uses its own origin (the production setup, where CloudFront serves both).

## How rooms behave

- Rooms hold 2–5 players. Codes are 4 letters and case-insensitive, and skip I and O.
- A match is 4 races for 2–3 players, 3 for 4 players and 2 for 5 players. Each race is on a 30-space track and ends when two racers finish; 1st gets 3 points, 2nd gets 1.
- Each turn has a 20 s timer, after which the server rolls for the player. A disconnected player is rolled for after 2 s, so the game never stalls. The results screen moves on to the next race after 15 s, or when the host clicks.
- After the match the host can take everyone back to the lobby for a rematch.
- Each guest's seat token lives in `localStorage`, so a refresh rejoins the same seat. Opening the room in a second tab takes over the seat from the first tab.
- In the lobby, a seat is released if its player stays disconnected for 60 s. After the game starts, seats are kept.
- If the host leaves, a connected player becomes host. A room with nobody connected for 30 minutes is deleted.
- Rooms live in memory for now; saving them to DynamoDB comes with the AWS milestone.

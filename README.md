# Myth Marathon

An online racing board game: draft creatures of myth, roll dice, and let their abilities wreck each other's races. See [PLAN.md](PLAN.md) for the full design.

**Status: milestone 5.** Rooms, joining by code, the lobby, reconnecting, the snake draft, secret racer picks, all 12 racer abilities and full multi-race matches work, with step-by-step move animation, timer bars and a phone-friendly layout. The AWS deployment (milestone 6) comes next.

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
| `server/internal/engine` | Rules engine: racer roster and abilities, draft, dice, turns, scoring, match flow. Pure and seeded, no I/O |
| `server/internal/room` | Rooms, seats, host, kick/leave, reconnect grace, idle cleanup, turn timers |
| `server/internal/httpapi` | REST endpoints, WebSocket handler, CORS |
| `server/internal/protocol` | JSON message types (mirrored in `web/src/lib/protocol.ts`) |
| `web/src/app` | Next.js pages: `/` and `/room?code=ABCD` (static export) |
| `web/src/lib` | API client, WebSocket hook with auto-reconnect, event playback for animation, guest seat storage |

## Server settings

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Listen port |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated browser origins allowed to call the API and open WebSockets |

The web app finds the server via `NEXT_PUBLIC_API_BASE`. If it's unset, a page on port 3000 uses port 8080 on the same host, and any other page uses its own origin (the production setup, where CloudFront serves both).

## How rooms behave

- Rooms hold 2–5 players. Codes are 4 letters and case-insensitive, and skip I and O.
- A match is 4 races for 2–3 players, 3 for 4 players and 2 for 5 players. Each race is on a 30-space track and ends when two racers finish; 1st gets 3 points, 2nd gets 1.
- The match opens with a snake draft from the 12-racer pool: seat order is shuffled, and each round reverses direction. Everyone drafts as many racers as there are races. Each draft pick has a 45 s timer, after which the server picks for the player.
- Before each race everyone secretly picks one racer they haven't raced yet (30 s, shared timer). Picks stay hidden from other players until all are in, then they're revealed together. A player with only one racer left is locked in automatically.
- Each turn has a 20 s timer, after which the server rolls for the player and takes the default for any ability prompt that turn. Ability prompts (Pied Piper's lure, Leprechaun's reroll, Sun Wukong's somersault) also have 20 s, and running out of time declines.
- Every racer has an ability; the rules for how they interact are at the top of `server/internal/engine/turn.go`. When everyone the game is waiting on is disconnected, it acts for them after 2 s, so the game never stalls. The results screen moves on to the next race after 15 s, or when the host clicks.
- After the match the host can take everyone back to the lobby for a rematch.
- Each guest's seat token lives in `localStorage`, so a refresh rejoins the same seat. Opening the room in a second tab takes over the seat from the first tab.
- In the lobby, a seat is released if its player stays disconnected for 60 s. After the game starts, seats are kept.
- If the host leaves, a connected player becomes host. A room with nobody connected for 30 minutes is deleted.
- Rooms live in memory for now; saving them to DynamoDB comes with the AWS milestone.

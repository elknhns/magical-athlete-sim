# Myth Marathon

An online racing board game: draft creatures of myth, roll dice, and let their abilities wreck each other's races. See [PLAN.md](PLAN.md) for the full design.

**Status: milestone 7.** Rooms, joining by code, the lobby, reconnecting, the snake draft, secret racer picks, all 12 racer abilities and full multi-race matches work, with step-by-step move animation, timer bars and a phone-friendly layout. The host can fill seats with bots, so you can also play alone. It ships as one Docker image for Fly.io, and games survive server restarts and deploys.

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

Or run the production image (site and server together) on http://localhost:8080:

```bash
docker build -t myth-marathon . && docker run --rm -p 8080:8080 myth-marathon
```

## Tests

```bash
cd server && go test -race ./...
```

```bash
cd web && pnpm lint && pnpm typecheck && pnpm build
```

## Layout

| Path | What |
|---|---|
| `server/cmd/server` | Entry point: HTTP + WebSocket on `$PORT` (default 8080) |
| `server/internal/engine` | Rules engine: racer roster and abilities, draft, dice, turns, scoring, match flow, bot moves. Pure and seeded, no I/O |
| `server/internal/room` | Rooms, seats, bots, host, kick/leave, reconnect grace, idle cleanup, turn timers, snapshots across restarts |
| `server/internal/httpapi` | REST endpoints, WebSocket handler, CORS, serving the exported site |
| `server/internal/protocol` | JSON message types (mirrored in `web/src/lib/protocol.ts`) |
| `web/src/app` | Next.js pages: `/` and `/room?code=ABCD` (static export) |
| `web/src/lib` | API client, WebSocket hook with auto-reconnect, event playback for animation, board geometry, guest seat storage |
| `web/scripts/board-art.ts` | Draws the board art into `web/public/board/` (`pnpm board-art`); rerun after changing `web/src/lib/board.ts` or the track length |
| `web/public/racers`, `web/src/lib/racerArt.ts` | Racer pictures, faces and card frame, exported from [`art/cards`](art/cards/README.md) by `web.py` |

## Server settings

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Listen port |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated extra browser origins allowed to call the API and open WebSockets (the server's own origin is always allowed) |
| `STATIC_DIR` | unset | Serve the exported web app from this directory at `/` (`/site` in the Docker image) |
| `DATA_DIR` | unset | Save rooms to `rooms.json` here every 30 s and on shutdown, and restore them on start (`/data` in the Docker image) |

The web app finds the server via `NEXT_PUBLIC_API_BASE`. If it's unset, a page on port 3000 uses port 8080 on the same host, and any other page uses its own origin (the production setup, where the Go server serves both).

## Deploy to Fly.io

One-time setup (needs a [Fly.io](https://fly.io) account with a card on file; the Free plan's $5/month covers this app):

1. Install and log in: `brew install flyctl`, then `fly auth login`.
2. Create the app without deploying. Keep the existing `fly.toml` when asked; if the name `myth-marathon` is taken, pick another and update `app` in `fly.toml`:
   ```bash
   fly launch --no-deploy --copy-config
   ```
3. Set `primary_region` in `fly.toml` to the region nearest your players (`fly platform regions` lists them).
4. First deploy, on a single machine (the volume is created automatically):
   ```bash
   fly deploy --ha=false
   ```
5. For automatic deploys on push to `main`, create a deploy token and save it as the `FLY_API_TOKEN` repository secret:
   ```bash
   fly tokens create deploy | gh secret set FLY_API_TOKEN
   ```

The game is then at `https://<app>.fly.dev`. Useful commands: `fly logs`, `fly status`, `fly ssh console`.

Keep it to **one machine**: rooms live in that machine's memory. `fly.toml` turns off auto-stop, and deploys use `--ha=false`.

## How rooms behave

- Rooms hold 2–5 players. Codes are 4 letters and case-insensitive, and skip I and O.
- In the lobby the host can add bots to open seats (and remove them like any player), so one person plus a bot is enough to start. Bots draft strong racers first, pick racers at random, reroll a 1–3 with the Leprechaun, save Sun Wukong's double for a 4+ or a finish, and only lure a racer into a trap with the Pied Piper. They move after about 1.5 s. A room closes when no people are left in it, bots or not; bots never become host.
- A match is 4 races for 2–3 players, 3 for 4 players and 2 for 5 players. Each race is on a 30-space track and ends when two racers finish; 1st gets 3 points, 2nd gets 1.
- The match opens with a snake draft from the 12-racer pool: seat order is shuffled, and each round reverses direction. Everyone drafts as many racers as there are races. Each draft pick has a 45 s timer, after which the server picks for the player.
- Before each race everyone secretly picks one racer they haven't raced yet (30 s, shared timer). Picks stay hidden from other players until all are in, then they're revealed together. A player with only one racer left is locked in automatically.
- Each turn has a 20 s timer, after which the server rolls for the player and takes the default for any ability prompt that turn. Ability prompts (Pied Piper's lure, Leprechaun's reroll, Sun Wukong's somersault) also have 20 s, and running out of time declines.
- Every racer has an ability; the rules for how they interact are at the top of `server/internal/engine/turn.go`. When everyone the game is waiting on is disconnected, it acts for them after 2 s, so the game never stalls. The results screen moves on to the next race after 15 s, or when the host clicks.
- After the match the host can take everyone back to the lobby for a rematch.
- Each guest's seat token lives in `localStorage`, so a refresh rejoins the same seat. Opening the room in a second tab takes over the seat from the first tab.
- In the lobby, a seat is released if its player stays disconnected for 60 s. After the game starts, seats are kept.
- If the host leaves, a connected player becomes host. A room with nobody connected for 30 minutes is deleted.
- Rooms live in memory. With `DATA_DIR` set they're saved to disk every 30 s and on shutdown, and restored on start: players' tabs reconnect on their own, and restored games wait 30 s for players before the server plays for them.

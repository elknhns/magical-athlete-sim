# Myth Marathon

An online racing board game: draft creatures of myth, roll dice, and let their abilities wreck each other's races. See [PLAN.md](PLAN.md) for the full design.

**Status: milestone 13.** Rooms, joining by code, the lobby, reconnecting, the snake draft, secret racer picks, 26 base racers plus a 12-racer Nusantara pack, four boards with tiles and full multi-race matches work, with step-by-step move animation, timer bars and a phone-friendly layout. The host can fill seats with bots, so you can also play alone, and anyone with the code can watch. The rules are at `/rules` and behind the “?” during a game. It ships as one Docker image for Fly.io, and games survive server restarts and deploys.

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
cd content && go test ./...
```

```bash
cd web && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

In Chrome, two players and a spectator on the real server (it serves the last build, and takes about a minute):

```bash
cd web && pnpm test:e2e
```

After changing a Go type that the website uses, run `cd web && pnpm gen` and commit `web/src/lib/gen`; CI checks that it is up to date.

## Layout

| Path | What |
|---|---|
| `content` | What players read: `racers.json`, `notes.json` (each racer's fine print, for the rules page) and `boards/*.json`, with a Go module that checks and embeds them |
| `server/cmd/server` | Entry point: HTTP + WebSocket on `$PORT` (default 8080) |
| `server/internal/engine` | Rules engine: racer roster and abilities, draft, dice, turns, scoring, match flow, bot moves. Pure and seeded, no I/O |
| `server/internal/room` | Rooms, seats, bots, host, kick/leave, reconnect grace, idle cleanup, turn timers, snapshots across restarts |
| `server/internal/httpapi` | REST endpoints, WebSocket handler, CORS, serving the exported site |
| `server/internal/protocol` | JSON message types (`web/src/lib/gen` is generated from them) |
| `web/src/app` | Next.js pages: `/`, `/rules` and `/room?code=ABCD`, with `&watch=1` to watch (static export) |
| `web/src/lib` | API client, WebSocket hook with auto-reconnect, event playback for animation, board layout, guest seat storage |
| `web/src/lib/audio` | All sound, made in the browser with Web Audio (no audio files): `steps.ts` has a footstep for every racer, `sfx.ts` a sound for every game event, `music.ts` the songs |
| `web/scripts/gen-types.ts` | Generates `web/src/lib/gen` from the Go types with tygo (`pnpm gen`) |
| `web/scripts/meadow-art.ts` | Draws the background, `web/public/board/meadow.svg` (`pnpm meadow-art`) |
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
- Up to 20 people can watch a room without a seat, at any point in the game. They see what every player sees, never secret picks, and can't do anything. They don't keep a room open.
- In the lobby the host can add bots to open seats (and remove them like any player), so one person plus a bot is enough to start. Bots draft strong racers first, pick racers at random and use simple rules for each ability. They move about a second after the last move has been shown. A room closes when no people are left in it, bots or not; bots never become host.
- The host sets the boards (one, a rotation, or random) and whether the Nusantara pack joins the draft. Everyone in the lobby sees the settings.
- A match is 4 races. Each ends when two racers finish; later races pay more: 1st and 2nd get 3 and 1 points in race 1, 4 and 2 in races 2 and 3, and 5 and 3 in race 4. Every laurel tile a racer moves onto gives 1 more. The most points win, and a tie is shared.
- The match opens with a snake draft: seat order is shuffled, and each round reverses direction. The second deal starts with the player after the one who started the first. Everyone drafts 4 racers, 2 from each of two deals; a deal has exactly 2 racers per player, so all of them are taken. Each draft pick has a 45 s timer, after which the server picks for the player.
- Before each race everyone secretly picks one racer they haven't raced yet (30 s, shared timer). Picks stay hidden from other players until all are in, then they're revealed together. A player with only one racer left is locked in automatically.
- A race opens with its track, its racers and a roll for who goes first: the highest roll does, ties roll again, and the others follow in seat order.
- You hold the button to shake the die and let go to throw it. How you throw is mixed into the server's own dice (`stir` in `engine.go`), so it decides what comes up, but nobody can aim for a number and every number stays as likely.
- Each turn has a 20 s timer, after which the server rolls for the player. Ability prompts also have 20 s, or 8 s during someone else's turn, and running out of time declines. A player that Pandora makes roll throws the die themselves, and so does Sun Wukong's player for each extra die; if they take too long, the server does. Timers start when the last moves have been shown on screen (`pace.go`).
- The rules for how abilities interact are in [docs/roster-v2.md](docs/roster-v2.md#rulings) and at the top of `server/internal/engine/turn.go`. When everyone the game is waiting on is disconnected, it acts for them after 2 s, so the game never stalls. The results screen moves on to the next race after 15 s, or when the host clicks.
- After the match the host can take everyone back to the lobby for a rematch.
- Each guest's seat token lives in `localStorage`, so a refresh rejoins the same seat. Opening the room in a second tab takes over the seat from the first tab.
- In the lobby, a seat is released if its player stays disconnected for 60 s. After the game starts, seats are kept.
- If the host leaves, a connected player becomes host. A room with nobody connected for 30 minutes is deleted.
- Rooms live in memory. With `DATA_DIR` set they're saved to disk every 30 s and on shutdown, and restored on start: players' tabs reconnect on their own, and restored games wait 30 s for players before the server plays for them.

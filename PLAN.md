# Myth Marathon — Implementation Plan (draft for review)

> Status: **proposal**. Nothing is built yet. Working title: **Myth Marathon**, a wacky race between creatures of myth and folklore. Everything below can change after your review.

## 1. Goal

An online multiplayer racing board game:

- A **host** creates a room and gets a short **room code** (e.g. `KQ7F`).
- Others **join with the code** and play as **guests** (display name only, no sign-up).
- The server enforces the rules, including a **snake draft** of racers.
- Runs on **Fly.io** (originally planned for AWS; see section 4).

## 2. Rules (v1)

All numbers live in one rules config so they are easy to tune.

**Players:** 2–5.

**Draft size (racers per player = races per match).** With only 12 racers in v1, this depends on player count:

| Players | Racers each | Races |
|---|---|---|
| 2–3 | 4 | 4 |
| 4 | 3 | 3 |
| 5 | 2 | 2 |

Once the roster grows to about 20 racers, every player count moves to 4 / 4.

**Match flow**
1. **Lobby.** The host starts the game once at least 2 players have joined.
2. **Snake draft.** Seat order is randomized. Picks go 1→N, then N→1, and so on until everyone has their quota. Each pick has a 45 s timer; on timeout a random racer is picked.
3. **Each race**
   1. **Secret pick.** Every player chooses one racer they haven't used yet. All picks are revealed at once.
   2. **Setup.** Racers start on space 0 of a 30-space track; the finish is space 30. Turn order is the order picks were revealed, starting with a different player each race.
   3. **Turn.** The active racer rolls 1d6, then: ability hooks → movement → pass/land triggers → next racer. Any number of racers can share a space.
   4. **Finish.** The race ends as soon as **two racers** reach or cross the finish line.
   5. **Score.** 1st place gets **3 points**, 2nd place gets **1 point**.
4. **Winner.** After the last race, the highest total wins. Ties are broken by most 1st places; if still tied, the players share the win.

## 3. Starting roster (12 racers)

Original abilities that interact in the same ways a racer-ability game needs: passing, landing, pushing, tripping, rerolls, and once-per-race powers. Characters are mythological, folklore, or public-domain literary figures.

A proposal that takes the roster past 20, plus a Nusantara expansion pack, is in [docs/roster-v2.md](docs/roster-v2.md). A proposal for many boards, with different shapes and tiles, is in [docs/boards.md](docs/boards.md). How the code changes to support both, and the UI redesign, is in [docs/tech-design.md](docs/tech-design.md).

| # | Racer | Ability | Trigger type |
|---|---|---|---|
| 1 | **Medusa** | *Stone Gaze.* Any racer that would pass Medusa stops on the space just past her. | others' movement |
| 2 | **Sun Wukong** | *Cloud Somersault.* Once per race, after rolling, may move double the roll. | decision, once per race |
| 3 | **Count Dracula** | *Bloodsucker.* Moves +1 extra for every racer he passes during his move. | own pass |
| 4 | **The Hare** | *Overconfident.* Moves roll +2, but skips his turn if he is in sole 1st place when it starts. | turn start |
| 5 | **The Tortoise** | *Slow and Steady.* Always moves exactly 3, or 5 if in last place when his turn starts. Never rolls. | roll replacement |
| 6 | **Cyclops** | *Stomp.* After he moves, every other racer on his space is knocked back 2. | own landing |
| 7 | **Robin Hood** | *Rob the Rich.* When he passes the race leader, that racer moves back 1 and Robin moves forward 1. | own pass |
| 8 | **Pied Piper** | *Lure.* At the start of his turn, may pull one racer within 3 spaces behind him onto his space. | decision, turn start |
| 9 | **Headless Horseman** | *Spooky.* Any racer that ends its move on his space trips (skips its next turn). | others' landing |
| 10 | **Kraken** | *Tentacles.* When another racer ends its move exactly 1 space ahead of the Kraken, it is dragged back onto his space. | others' landing |
| 11 | **Leprechaun** | *Luck o' the Irish.* May reroll once per turn and must keep the second roll. | decision, roll |
| 12 | **Baba Yaga** | *Chicken-Leg Hut.* Whenever any other racer rolls a 6, Baba Yaga moves 2. | others' roll |

Resolution rules for interactions:
- Triggers resolve active racer first, then in turn order.
- "Passing" means ending your own move ahead of a racer that was strictly between your start and end spaces. "Alone in 1st/last" means strictly ahead of/behind every other racer, finished ones included.
- Movement caused by an ability (pull, knock-back, drag, Baba Yaga's hop) does **not** trigger pass abilities. Landing triggers fire once per ability move. These two rules prevent infinite loops.
- Every decision has a 20 s timer with a sensible default (decline, or keep the roll).

## 4. Hosting: Fly.io

**Chosen: one Fly.io machine running a single Docker image** — the Go game server, which also serves the exported website. (The original plan was AWS — EC2 behind CloudFront with DynamoDB — but the new AWS sign-up flow got in the way, and Fly is far less setup for one always-on server.)

### What runs where

| Piece | Where | Notes |
|---|---|---|
| Website | Go server (`STATIC_DIR=/site`) | The static Next.js export, baked into the image. Hashed assets are cached for a year; pages are revalidated, so a deploy shows up right away. |
| Game server | One `shared-cpu-1x` machine, 256 MB | Never auto-stopped, never more than one (rooms live in memory). |
| HTTPS + WebSockets | Fly's proxy | Free `https://<app>.fly.dev` address and certificate. The server pings every 20 s so idle sockets stay open. Custom domains are free to add later (`fly certs add`). |
| Room snapshots | 1 GB Fly volume at `/data` | `rooms.json`, written every 30 s and on shutdown, read on start. |
| Logs | `fly logs` | JSON logs from the server. |

### Cost

Fly's Free plan includes $5 of usage a month (a card must be on file). This app uses about $2.20–3 for the machine (depends on region) plus $0.15 for the volume and pennies of bandwidth, so it should cost **$0** at hobby traffic. Going over $5 bills the difference; it doesn't stop the app.

### Deploys

- **GitHub Actions on push to `main`:** run the Go and web checks, then `flyctl deploy --remote-only --ha=false` (Fly builds the image). The deploy step is skipped until the `FLY_API_TOKEN` repo secret exists.
- The token is a deploy token scoped to this one app (`fly tokens create deploy`).
- **Restarts and deploys keep games going:** on SIGTERM the server saves all rooms and drops connections *without* telling players the room closed; their tabs show "Reconnecting…" and rejoin the restarted server with the same seat token. Restored games give players 30 s to come back before the server starts playing for them.

### Trade-offs and upgrade path

- **One machine, no failover.** If the host fails, Fly restarts the machine (the volume is tied to its host). Losing the volume loses only in-progress games. Fine for playing with friends.
- **Capacity.** A 256 MB shared CPU easily handles dozens of simultaneous rooms of a turn-based game.
- **If it outgrows this:** more machines need rooms pinned to a machine (Fly's `fly-replay` header can route a room code to its machine) or shared storage.

## 5. Architecture

```
Browser (Next.js static site)
   │  HTTPS: pages, REST (create/join room)
   │  WSS:   game events
   ▼
Fly proxy (TLS) ──► one machine: Go game server ──► /data volume (rooms.json)
                    ├─ /api/*, /ws, /healthz
                    └─ everything else: the static site
```

- Each room is one goroutine-safe object that owns its state. Rooms are snapshotted to disk periodically and on shutdown, so they survive a deploy or restart.
- One origin for site and API, so there's no CORS in production.

## 6. Repository layout

```
/web            Next.js (App Router) + TypeScript, Tailwind, Zustand
/server         Go module
  /cmd/server         main: HTTP + WebSocket
  /internal/engine    pure, deterministic rules engine (no I/O)
  /internal/racers    one file per racer
  /internal/room      lobby, seats, timers, broadcast, reconnect
  /internal/protocol  message types (source of truth for TS types)
Dockerfile      production image (site + server), used by Fly
fly.toml        Fly.io app config
docker-compose.yml    local: server + Next dev server
```

TypeScript types are generated from the Go protocol structs with `tygo` and checked in CI, so frontend and backend can't drift apart.

## 7. Game engine (Go)

- **Pure state machine:** `Apply(state, action) → (state', events[])`. The seeded RNG is stored in the state, so every game is replayable and unit-testable.
- **Phases:** `Lobby → Draft → SecretPick → Racing → RaceEnd → … → MatchEnd`.
- **Racer hooks:** `OnTurnStart`, `ReplaceRoll`, `OnRoll` / `OnAnyRoll`, `ModifyMove`, `OnPass` / `OnPassed`, `OnLand` / `OnOtherLand`, `OnFinish`. Each racer implements only the hooks it needs.
- **Decisions:** the engine emits `PendingDecision{player, options, deadline}` and pauses. The room layer handles the prompt and the timeout default.
- **Hidden information:** each player receives a projected view of the state, so secret picks stay hidden until the reveal.
- **Event log:** events such as `Rolled`, `Moved`, `AbilityTriggered` and `Tripped` are streamed to clients, which animate them step by step.

## 8. Protocol

- `POST /api/rooms {name}` returns `{code, playerId, token}`. The creator becomes host.
- `POST /api/rooms/{code}/join {name}` returns `{playerId, token}`.
- `GET /ws?code=…&token=…` opens the WebSocket.
  - **Client → server:** `start`, `kick`, `addBot`, `draftPick`, `secretPick`, `roll`, `decide`, `rematch`
  - **Server → client:** a `snapshot` on connect, then `events` (event list + new view) per change, and `error` on rejected actions
- The server validates every action; the client only renders.
- **Reconnect:** the token is stored in `localStorage`. A disconnected player has a 60 s grace period, after which the server plays for them with timeout defaults.

## 9. Frontend

Pages:
- `/` — enter a name, then create a room or join one by code
- `/room/[code]` — one page whose content follows the game phase

Components:
- Lobby: seat list and host controls
- Draft board: pool of racer cards, a pick-order strip and a timer
- Secret pick: your remaining racers
- Race board: an illustrated U-shaped track (one shared track, no lanes) with numbered spaces. Racers on the same space crowd together, and tokens walk space by space around the bends. The board turns with the screen: landscape opens upwards, portrait opens to the left. The art is original SVG in a cartoon style (thick outlines, the Kraken's lake, Baba Yaga's hut, a grandstand of cheering blobs), generated by `web/scripts/board-art.ts` from the same geometry the tokens use (`web/src/lib/board.ts`).
- Ability prompt dialog
- Event log
- Scoreboard

Racer art: emoji on coloured tokens (one ring colour per seat), with a slot to drop in illustrations later.

## 10. Testing

- **Go:** table tests for each racer, pairwise interaction tests (e.g. Medusa vs. Dracula, Kraken vs. Robin Hood), golden replays from fixed seeds, and a fuzz test that random legal play always finishes a match.
- **Room layer:** WebSocket integration tests with several simulated clients.
- **Web:** Vitest + React Testing Library for components, plus one Playwright end-to-end test where a host and 2 guests play a full match on docker-compose.

## 11. Milestones

1. **Skeleton ✅** — monorepo, docker-compose, create/join room, lobby over WebSocket, reconnect. Rooms are in memory (snapshotted to disk since milestone 6). The room page is `/room?code=ABCD` so the site stays a static export.
2. **Race core ✅** — a race with plain racers, scoring, a multi-race match, turn timers with auto-roll, results and final standings, rematch. Racers are dealt at random until the draft lands.
3. **Draft ✅** — snake draft with timers and auto-draft, secret pick per race with simultaneous reveal (picks never leave the server early), forced last pick.
4. **Abilities ✅** — all 12 racers, ability prompts with timeouts, per-racer and pairwise interaction tests, and a test that 300 random matches always finish. Abilities are plain functions in the turn sequence rather than a hook interface; that's simpler at 12 racers and can become hooks when the roster grows.
5. **UI polish ✅** — each turn's events play back one at a time on the track (results and scores wait for the last move), timer bars on every countdown, a highlighted event log, tap-a-racer ability info, phone layout checked at 375 px.
6. **Hosting (Fly.io):** one Docker image (Go server serving the site), `fly.toml` with a volume, room snapshots that survive restarts and deploys, GitHub Actions test + deploy. Written and tested locally in Docker; the first deploy needs a Fly account.
7. **Bots ✅** — the host adds bots to open seats in the lobby (removed with kick). Bots move on their own 1.5 s timer using simple rules in the engine (`BotAct`): draft by a strength ranking, random secret picks, reroll 1–3, double on 4+ or to finish, lure only into a trap (checked on a copy of the game). They use the match's seeded RNG and are saved with room snapshots.
8. **Stretch:** more racers, spectators.

## 12. Still open

- Game name: keep "Myth Marathon"?
- Fly region (`primary_region` in `fly.toml`, currently `sin`), and a custom domain later?
- Track length (30) and points (3/1) are first guesses; they will be tuned through playtesting.

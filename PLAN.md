# Myth Marathon — Implementation Plan

> Status: **built and live** at https://myth-marathon.fly.dev. Milestones 1–13 are done ([section 11](#11-milestones)); the racers now meet on 14 cards (18); the box covers come next, once there are image credits.

## 1. Goal

An online multiplayer racing board game:

- A **host** creates a room and gets a short **room code** (e.g. `KQ7F`).
- Others **join with the code** and play as **guests** (display name only, no sign-up).
- The server enforces the rules, including a **snake draft** of racers.
- Runs on **Fly.io** (originally planned for AWS; see section 4).

## 2. Rules (v1)

All numbers live in one rules config so they are easy to tune.

**Players:** 2–5.

**Draft size (racers per player = races per match).** 4 racers and 4 races for every player count. The base set has 26 racers, so even 5 players (20 picks) have some left over.

**Room settings (host, in the lobby).** Which boards to race on (one, a rotation, or drawn at random), and which racer packs (Nusantara, Tall Tales, Norse) join in. And whether racers are drafted or dealt at random.

**Match flow**
1. **Lobby.** The host starts the game once at least 2 players have joined and everyone is ready.
2. **Snake draft.** Seat order is randomized. There are two deals. Each puts 2 racers per player face up, and everyone drafts 2 of them: picks go 1→N, then N→1. The second deal starts one seat further on. The last racer of a deal goes to its player without a choice. Each pick has a 45 s timer; on timeout a random racer is picked.
3. **Each race**
   1. **Secret pick.** Every player chooses one racer they haven't used yet. All picks are revealed at once.
   2. **Setup.** Racers start on space 0; how many spaces there are to the finish depends on the board (30 on Meadow Run). Everyone rolls a die: the highest goes first (ties roll again), and the others follow in seat order.
   3. **Turn.** The active racer rolls 1d6, then: ability hooks → movement → the tile it lands on → pass/land triggers → next racer. Any number of racers can share a space.
   4. **Finish.** The race ends as soon as **two racers** reach or cross the finish line.
   5. **Score.** 1st place gets **3 points**, 2nd place gets **1 point**. Every laurel tile a racer moves onto is **1 more point**, and a few abilities give, take or steal points too.
4. **Winner.** After the last race, the highest total wins. Ties are broken by most 1st places; if still tied, the players share the win.

## 3. Roster and boards

65 racers: a base set of 26, a Nusantara pack of 13, a Tall Tales pack of 14 and a Norse pack of 12. Characters are mythological, folklore, or public-domain literary figures, with original abilities. The list with rulings is in [docs/roster-v2.md](docs/roster-v2.md); the eight boards and their tiles are in [docs/boards.md](docs/boards.md); how the code is set up for both is in [docs/tech-design.md](docs/tech-design.md).

What players read (names, ability texts, boards) lives in [`content/`](content), and both the server and the website use it from there.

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

Fly's Free plan includes $5 of usage a month (a card must be on file). This app uses about $2.20–3 for the machine (depends on region) plus $0.15 for the volume and pennies of bandwidth, so it should cost **$0** at hobby traffic. Going over $5 moves the account to the Developer plan, which bills the whole month's usage, not just the difference; it doesn't stop the app.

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
/content        racers.json and boards/*.json, checked and embedded by a small Go module
/web            Next.js (App Router) + TypeScript, Tailwind
/server         Go module
  /cmd/server         main: HTTP + WebSocket
  /internal/engine    pure, deterministic rules engine (no I/O)
  /internal/room      lobby, seats, timers, broadcast, reconnect
  /internal/protocol  message types (source of truth for TS types)
Dockerfile      production image (site + server), used by Fly
fly.toml        Fly.io app config
docker-compose.yml    local: server + Next dev server
```

TypeScript types are generated from the Go structs with `tygo` (`pnpm gen`), and CI fails when the checked-in ones are out of date, so frontend and backend can't drift apart.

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
- `POST /api/simulations {teams, settings}` returns `{code}` of a room to watch.
- `GET /ws?code=…&token=…` opens the WebSocket.
  - **Client → server:** `start`, `kick`, `addBot`, `settings`, `draftPick`, `secretPick`, `roll`, `decide`, `rematch`
  - **Server → client:** a `snapshot` on connect, then `events` (event list + new view) per change, and `error` on rejected actions
- The server validates every action; the client only renders.
- **Reconnect:** the token is stored in `localStorage`. A disconnected player has a 60 s grace period, after which the server plays for them with timeout defaults.

## 9. Frontend

Pages:
- `/` — enter a name, then create a room or join one by code
- `/room/[code]` — one page whose content follows the game phase

Components:
- Lobby: seat list and host controls
- Draft board: the dealt racer cards, every player's racers in pick order and a timer; a drafted card flies to its player
- Secret pick: your remaining racers
- Race board: drawn from the board file (`BoardArt.tsx`), in whichever orientation fits the screen better. Racers on the same space crowd together, and tokens walk space by space around the corners. The meadow behind every screen is generated by `web/scripts/meadow-art.ts`.
- Ability prompt dialog
- Event log
- Scoreboard

Racer art: illustrated cards and faces from `art/cards`, with one ring colour per seat.

## 10. Testing

- **Go:** table tests for each racer, pairwise interaction tests (e.g. Medusa vs. Dracula, Kraken vs. Robin Hood), golden replays from fixed seeds, and a fuzz test that random legal play always finishes a match.
- **Room layer:** WebSocket integration tests with several simulated clients.
- **Web:** Vitest + React Testing Library for components, plus Playwright on the real Go server serving the exported site: two players draft, pick in secret and race a few turns while a spectator watches, with refreshes in between. A whole match isn't played in the browser, because the animations make that take many minutes; the Go tests play those.

## 11. Milestones

1. **Skeleton ✅** — monorepo, docker-compose, create/join room, lobby over WebSocket, reconnect. Rooms are in memory (snapshotted to disk since milestone 6). The room page is `/room?code=ABCD` so the site stays a static export.
2. **Race core ✅** — a race with plain racers, scoring, a multi-race match, turn timers with auto-roll, results and final standings, rematch. Racers are dealt at random until the draft lands.
3. **Draft ✅** — snake draft with timers and auto-draft, secret pick per race with simultaneous reveal (picks never leave the server early), forced last pick.
4. **Abilities ✅** — all 12 racers, ability prompts with timeouts, per-racer and pairwise interaction tests, and a test that 300 random matches always finish. Abilities are plain functions in the turn sequence rather than a hook interface; that's simpler at 12 racers and can become hooks when the roster grows.
5. **UI polish ✅** — each turn's events play back one at a time on the track (results and scores wait for the last move), timer bars on every countdown, a highlighted event log, tap-a-racer ability info, phone layout checked at 375 px.
6. **Hosting (Fly.io):** one Docker image (Go server serving the site), `fly.toml` with a volume, room snapshots that survive restarts and deploys, GitHub Actions test + deploy. Written and tested locally in Docker; the first deploy needs a Fly account.
7. **Bots ✅** — the host adds bots to open seats in the lobby (removed with kick). Bots move on their own 1.5 s timer using simple rules in the engine (`BotAct`): draft by a strength ranking, random secret picks, reroll 1–3, double on 4+ or to finish, lure only into a trap (checked on a copy of the game). They use the match's seeded RNG and are saved with room snapshots.
8. **Content and types ✅** — racer texts and boards in `content/`, TypeScript types generated from Go.
9. **Base set ✅** — 26 racers, 4 races for every player count.
10. **Boards and tiles ✅** — Meadow Run, Serpent Path, Crossroads and Temple of Gongs; the host picks how they are used.
11. **UI redesign ✅** — every screen follows the design canvas.
12. **Nusantara pack ✅** — 12 more racers, switched on per room.
13. **Rules, spectators, web tests ✅** — the rules at `/rules` and behind the “?” in a game, with each racer's fine print (`content/notes.json`); anyone with the code can watch without a seat, up to 20 per room; Vitest and Playwright run in CI. The three weakest racers (the Tortoise, Si Kabayan, Arjuna) got stronger.
14. **Tall Tales ✅** — the boards Beanstalk and Fairy Rings, with tiles that jump, the Hidden City with traffic lights and Mountain Pass with a fork, and Sisyphus, Pegasus, Davy Jones, Don Quixote and Tuyul, who play with points and the start. What is next is in [docs/expansion.md](docs/expansion.md).
15. **Changelog ✅** — changes to racers and boards in `content/changelog.json`; every page shows a bar until a player has seen them, and `/changelog` has them all. Each entry has a version, which the tests check.
16. **Norse pack ✅** — 12 racers who play with fate, trips, the prizes and the end of the race.
17. **Ready for the public, part 1 ✅** — Moon Cow, Malin Kundang and Ondel-Ondel take over from Hanuman, Garuda and Barong with the same abilities; a credits page; an anonymous match log, and `/stats` with play rates, win rates and who comes back.
18. **After that: racers meet on the cards** — see [Racers meet on the cards](#racers-meet-on-the-cards).
19. **Ready for the public, part 2 ✅** — limits on new rooms, a button to race against bots right away, a picture for link previews (`web/scripts/share-image.mjs`), and bots that no longer go round in circles at a traffic light.
20. **Print export ✅** — `node scripts/print.mjs` in `web` makes A4 PDFs for playtests on paper in `print/` (not in git): cards, boards, tokens and rules, from the same content and drawings as the game.
21. **More ways to play ✅** — simulations of teams you put together, matches without a draft, and auto roll.
22. **Ready for the public, part 3 ✅** — after a match, players are asked once whether they want a printed edition and whether they may be counted; until they agree, no id is made up (`components/Questions.tsx`, a switch on `/credits`). Bots share a budget for thinking, so a busy day doesn't slow the game down, and unknown pages have one of their own.

### Racers meet on the cards

Side figures, animals or people, that say nothing about the racer make way for other racers, and so do nameless ones where a racer tells the story better. That way the cards show one world. Fourteen cards, each showing a meeting that could happen in a race:

| Card | Now | Instead |
|---|---|---|
| The Tortoise ✅ | a snail | strolls past the Hare, fast asleep |
| Nyi Roro Kidul ✅ | a fish | her wave sinks Malin Kundang's ship |
| Kuntilanak ✅ | a bat | Dracula in his bat form, scared of her |
| Skuld ✅ | a goose | the Leprechaun has to roll his lucky dice again |
| Njord ✅ | a seagull | blows Sun Wukong off course, cloud and all |
| Sisyphus ✅ | a goat | Charon waits with his hand out: Sisyphus once cheated death |
| Davy Jones ✅ | a crab | has Captain Ahab, who went down with his whale, on his chain |
| Arjuna ✅ | a coconut | one arrow has found Achilles' heel |
| Tuyul ✅ | a piggy bank | runs off towards us with the sack, Robin Hood behind him, pockets empty, shouting after him; the lanes run towards us too |
| Springheel ✅ | a cat on a chimney | leaps over Baba Yaga's hut |
| Medusa ✅ | a nameless statue | Cassandra, turned to stone in the middle of her warning |
| Eris ✅ | two children | Atalanta behind her, close to us, and Achilles in front of her, further away, both reach for the golden apple, as her ability swaps first and last |
| Sphinx ✅ | an explorer | Echo answers the riddle by repeating it |
| Remora ✅ | a cape and a boot | rides on the Tortoise, as real remoras ride on turtles |

- **Guests come from the racer's own pack or the base set,** never from another pack: whoever owns the card then knows everyone on it. A base card shows only base racers, as not every player has a pack.
- **A card without a guest is fine:** Charon and Valkyrie are alone, and so is Vidar. Fenrir biting his boot, as at Ragnarök, needed explaining.
- **A meeting never contradicts the rules:** nobody drags Hermes, for one.
- **Figures from a racer's own story stay:** the Piper's rats, Kancil's crocodiles, Ahab's whale, the Cyclops' sheep, Hel's hound, Faust's devil, Malin Kundang's mother, Pandora's monsters and so on.
- **The racer of the card stays the biggest,** and the guest is recognisable at card size.
- **Sizes make sense:** two people are about the same size, also when one is a guest. If there is no room, the guest is cut off by the edge or stands behind the racer, and isn't made smaller. Only giants (Davy Jones), children (Tuyul) and things far away differ.
- Figma's image tool draws the guest on its own, from a description of its card; `art/cards/guests.py` puts it on the card, so the racer itself stays as it is.

## 12. Still open

Decided: the game is called Myth Marathon and lives at `myth-marathon.fly.dev`.

- Fly region (`primary_region` in `fly.toml`, currently `sin`).
- Points (3/1), the boards' tiles and the racers' strength are first guesses; they will be tuned through playtesting. In bot matches Icarus is the strongest racer (about 2.4 points a race), with Echo, Baba Yaga and the Hare next (2.3), and Cyclops, Cassandra, Nyi Roro Kidul, Achilles and Loki the weakest (1.3 to 1.4).

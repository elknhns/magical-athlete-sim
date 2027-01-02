# Myth Marathon

An online racing board game for 2–5 players: draft creatures of myth, roll dice, and let their abilities wreck each other's races. No sign-up, on phone or desktop.

**▶ Play: [myth-marathon.fly.dev](https://myth-marathon.fly.dev)** — host a race and send the 4-letter code to friends, or fill the seats with bots and play alone.

<p>
  <img src="docs/screenshots/board-desktop.jpg" alt="Desktop race on Mountain Pass: Moon Cow may leap to the leader instead of rolling" width="70%">
  <img src="docs/screenshots/board-mobile.jpg" alt="Phone race on Meadow Run: Arjuna's rain of arrows trips two racers" width="20%">
</p>

A match is a **snake draft**, then **4 races**. Before each race everyone secretly picks one of their racers, and each racer breaks the rules in its own way:

| Racer | Ability |
|---|---|
| **Sphinx** | Whenever another racer rolls the same number as the roll just before it, it doesn't move. |
| **Kraken** | When another racer ends its move within 3 spaces ahead of me, I drag it back onto my space. |
| **Eris** | Once per race, instead of rolling, I may flip everyone's order, mine too. |
| **Roro Jonggrang** | Once per race, when another racer would cross the finish line, I may stop it on the last space before the finish. |

There are **65 racers** (26 in the base set, 13 from Indonesian folklore in the Nusantara pack, 14 in the Tall Tales pack and 12 in the Norse pack) and **8 boards**. The [rules page](https://myth-marathon.fly.dev/rules) has them all.

## Highlights

- **The server decides everything.** The rules engine runs only in the Go server. Browsers send intents ("roll", "use my ability on Loki") and draw what comes back.
- **Abilities can interrupt anyone's turn.** A roll can stop halfway to ask another player something, and their answer changes what happens next. The rules still read as straight-line code, because the engine [replays the step](#abilities-that-stop-to-ask) instead of juggling callbacks.
- **Secret picks stay secret.** Other players and spectators are told *that* you locked in, never *what*. A browser test reads the spectator's raw WebSocket messages to prove it.
- **Games survive deploys.** Rooms are saved on shutdown and restored on start, even in the middle of an ability prompt. Open tabs reconnect to the same seat.
- **Clocks wait for the animation.** A turn timer starts once the last move has been shown, so nobody loses thinking time to a long chain of abilities, and bots don't run ahead of what people see.
- **Tested by playing.** Every racer has its own tests, and a fuzz test plays 1,500 random matches with all 65 racers on every run. The same test plays 20,000 matches in about 3 seconds on a laptop.

<p>
  <img src="docs/screenshots/draft-desktop.jpg" alt="Snake draft: a drafted card flies to its player" width="49%">
  <img src="docs/screenshots/abilities-desktop.jpg" alt="Crossroads board: Arjuna trips every racer within 5 spaces" width="49%">
</p>

<p align="center">
  <img src="docs/screenshots/home-mobile.jpg" alt="Home screen on a phone" width="24%">
  <img src="docs/screenshots/draft-mobile.jpg" alt="Snake draft on a phone" width="24%">
  <img src="docs/screenshots/secret-pick-mobile.jpg" alt="Secret pick on a phone: four racer cards, and what the others have left" width="24%">
</p>

## What's in the game

- **Rooms** for 2–5 players with a 4-letter code or an invite link, bots for empty seats, and up to 20 spectators.
- **Simulations:** put 2–5 teams together, pick the tracks and watch bots race them.
- **Draft or no draft:** the host can have racers dealt at random instead.
- **A dice throw you can feel:** hold to shake, let go to throw. How you throw changes the result, but nobody can aim for a number. Or switch on auto roll, which only asks when there is something to choose.
- **Boards with tiles** that push racers forward or back, trip them or give a point, and two with shortcuts: beanstalks to climb, fairy rings that work both ways, and a giant who kicks you down. The host picks one board, a rotation or random ones, without repeats.
- **Every move is shown:** tokens walk space by space, ability cards pop up with their text, drafted cards and trophies fly to their player. With reduced motion turned on, tokens jump straight to their space.
- **Sound without audio files:** the music, a footstep for every racer and the effects are all synthesised in the browser with Web Audio.
- **Balance by numbers:** a private page compares how often each racer is picked and wins with pure chance, from anonymous match results.
- **Nobody can stall a game:** every decision has a timer, and the server plays on for people who are gone.

## System design

### Goals

1. **Rules live in one place.** What a racer may do, and what happens when two abilities collide, is decided by one engine.
2. **Adding a racer stays easy.** Its rules should read like its card, even when it interrupts someone else's turn.
3. **A dropped connection is normal.** Phones lock, tabs refresh, servers restart. None of that should end a game.
4. **Cheap and simple to run.** One small machine, one Docker image, no database.

### Overview

```
        Browser (Next.js static export)                 One Go server on Fly.io
 ┌────────────────────────────────────────┐      ┌────────────────────────────────────┐
 │ RoomScreen: lobby · draft · race       │      │ httpapi   REST, WebSocket, and the │
 │   renders the RoomView it was sent     │ WSS  │           exported site itself     │
 │ usePlayback: plays events one by one   │◄────►│ room      seats · timers · bots ·  │
 │ useRoom: socket, reconnect, seat token │ JSON │           spectators · snapshots   │
 └───────────────────┬────────────────────┘      │ engine    draft · turns · abilities│
                     │                           └─────────────────┬──────────────────┘
                     └────────►  content/ (JSON)  ◄────────────────┘
                          racer texts and boards, one copy for both
```

| Layer | Where | Knows about |
|---|---|---|
| **Engine** | `server/internal/engine` | Rules only. No I/O, no clock, no goroutines; all randomness comes from a seeded generator inside the state. |
| **Room** | `server/internal/room` | Seats, timers, bots, who may see what. One mutex per room, so two players never act at the same moment. |
| **Transport** | `server/internal/httpapi` | HTTP, WebSockets and serving the site. |

### The life of one action

```mermaid
sequenceDiagram
    participant A as Player A
    participant S as Room (Go server)
    participant B as Player B
    A->>S: { type: "roll", throw: 48213 }
    S->>S: engine: roll, move, tile, abilities
    alt not allowed
        S-->>A: { type: "error", message }
    else allowed
        S-->>A: { type: "state", room: A's view, events }
        S-->>B: { type: "state", room: B's view, events }
        Note over A,B: both play the events back
        Note over S: the next timer waits for that
    end
```

Every update carries the **whole view** plus the **events** that led to it. The view makes reconnecting trivial: the newest message is all a tab needs. The events drive the animation, so the client never has to guess what happened between two states.

### Abilities that stop to ask

One roll can set off a chain. The Kraken drags a racer back, that racer lands on the Headless Horseman and trips, and Echo's player may want to copy the roll. Any link can need an answer from any player, and the server may restart while it waits.

A step (a roll and everything after it) remembers the race and the dice as they were when it began, plus the answers given so far:

```mermaid
flowchart LR
    A[start of the step] --> R[run the rules]
    R --> Q{a question<br/>with no answer yet?}
    Q -- no --> D[done: next turn]
    Q -- yes --> W[stop and ask the player]
    W -- answer added --> A
```

When an answer arrives, the step **runs again from its start** and gets one question further. The same dice and the same answers always give the same events, so the ones players have already seen are left out. An ability can therefore just ask in the middle of its code. This is Medusa, complete:

```go
case s.has(a, "medusa"):
	targets := keep(s.within(a, 1, 2), func(r *Runner) bool { return !r.Tripped && s.canTrip(a, r) })
	if t := s.choose(a, DecideStone, targets); t != nil {
		s.emit(ability(a, t, 0))
		s.trip(t, a)
	}
```

`choose` may take a player 20 seconds. No goroutine waits for it, and because an open question is plain data, it is saved and restored like the rest of the match. See [`step.go`](server/internal/engine/step.go).

### When abilities collide

With 65 racers there are hundreds of pairs, so the order is fixed instead of decided pair by pair:

1. The **tile** a racer lands on goes first, then the racers' abilities.
2. When several abilities apply, their owners go in **turn order**, starting from the active racer.
3. A tile never sets off another tile, and each landing ability works **once per move**, so every chain ends.

The fuzz test plays random matches to the end and checks along the way that the state and the events agree: a racer never moves from a space it wasn't on. The finer rulings are in [docs/roster-v2.md](docs/roster-v2.md#rulings).

### Fair dice you can throw

Holding and releasing the die sends a number describing the throw. The server mixes it into its own secret generator, so the throw really does decide what comes up. Since nobody outside the server knows the generator's state, a modified client can send any number it likes and gain nothing.

### Keeping two languages in step

- **Message types** are written once, in Go. The TypeScript types are generated from them, and CI fails if the checked-in copy is out of date.
- **Racer texts and boards** are JSON in [`content/`](content). The server embeds it, the website imports it, and tests check it: every racer has rules, and every board is one unbroken path.

### Rooms, reconnects and restarts

- **Seat tokens.** Joining gives you a random token, kept in `localStorage`. A refresh or a new tab with it takes the same seat back.
- **Snapshots, not a database.** Rooms live in memory and are written to one JSON file every 30 seconds and on shutdown. After a restart, the server gives players 30 seconds to come back before it plays for them.
- **Versioned saves.** When a release changes the rules so much that a saved match can't go on, its room comes back in the lobby with everyone still seated.

All timers and edge cases are in [docs/rooms.md](docs/rooms.md).

### Why this design

- **One machine instead of many.** A room is small and needs one owner. Keeping it in one process avoids a database, a message broker and distributed locks. The price is that the game can't scale past one machine without routing each room to its owner, and a crash can lose up to 30 seconds. For a party game that is a good trade.
- **Go for the server.** Idle WebSockets and timers are cheap, the engine is fast enough to fuzz on every run, and the result is one small binary.
- **A static site, served by the same server.** All game state arrives over the socket, so there is nothing to render on a server. One origin also means one deploy, and the page and the server always ship together.
- **SVG and DOM, not a canvas engine.** At most five tokens move at a time. Buttons and cards stay real elements that keyboards and screen readers can reach.

### Balancing with bots

Bots play thousands of matches with randomly drafted racers, which shows how many points each racer earns. That's how the weakest racers were found: the Tortoise, Si Kabayan and Arjuna all got stronger after those runs. To see the table yourself:

```bash
cd server && STRENGTH=1 go test ./internal/engine -run TestRacerStrength -v
```

## Tech stack

| Layer | Choice |
|---|---|
| Server | Go 1.27, `net/http`, [coder/websocket](https://github.com/coder/websocket) (its only outside dependency) |
| Frontend | Next.js 16 (static export), React 19, TypeScript, Tailwind CSS 4 |
| Sound | Web Audio, no audio files |
| Testing | `go test -race`, Vitest and Testing Library, Playwright |
| Hosting | One Docker image on Fly.io, deployed by GitHub Actions |

## Running locally

You need Go 1.27+, Node 24 (`.nvmrc`) and pnpm (`corepack enable` installs the pinned version).

Start the game server on port 8080:

```bash
cd server && go run ./cmd/server
```

In a second terminal, start the website on port 3000:

```bash
cd web && pnpm install && pnpm dev
```

Open http://localhost:3000, host a race, then open the invite link in a private window to join as a second player.

Or run the production image, site and server together, on http://localhost:8080:

```bash
docker build -t myth-marathon . && docker run --rm -p 8080:8080 myth-marathon
```

## Testing

```bash
(cd server && go test -race ./...)     # rules, rooms, WebSockets, random matches
(cd content && go test ./...)          # racer texts and boards
(cd web && pnpm lint && pnpm typecheck && pnpm test && pnpm build)
(cd web && pnpm test:e2e)              # two players and a spectator in Chrome, on the last build
```

`FUZZ=50000` in front of the server tests plays more random matches. After changing a Go type that the website uses, run `cd web && pnpm gen` and commit `web/src/lib/gen`.

After changing what a racer or a board does, or adding one, add an entry at the top of `content/changelog.json`: players see it the next time they open the site. Give it the next version: the second number goes up for new racers or boards (1.2 → 1.3), the third for changed ones (1.2 → 1.2.1), and the first for a big change, like one to the basic rules.

Every push to `main` runs all of this, builds the production image and checks its pages before it deploys. Setting up your own copy is described in [docs/deploy.md](docs/deploy.md).

## Project layout

```
content/                   Racer texts, rules notes, boards and the changelog (JSON), with a Go module that checks and embeds them
server/cmd/server/         Entry point
server/internal/engine/    Rules engine: draft, turns, abilities, scoring, bot moves
server/internal/room/      Rooms: seats, timers, bots, spectators, snapshots
server/internal/httpapi/   REST, WebSocket, serving the site
server/internal/stats/     Match log: who gets picked, who wins, who comes back
server/internal/protocol/  Message types (web/src/lib/gen is generated from them)
web/src/app/               Pages: /, /room, /rules, /changelog, /credits and /stats
web/src/components/        Lobby, draft, race board, prompts, results
web/src/lib/               Socket, event playback, board layout, sound
web/scripts/               Type generator, board background art
art/cards/                 Racer cards and the scripts that build them
docs/                      Design notes
```

More to read: [racers and rulings](docs/roster-v2.md) · [boards](docs/boards.md) · [tech design](docs/tech-design.md) · [plan and milestones](PLAN.md)

## Credits

The format, drafting racers with powers and picking one in secret for each race, is inspired by the board game *Magical Athlete*. Myth Marathon is a non-commercial portfolio project and isn't affiliated with that game or its publishers. Its characters come from mythology, folklore and public-domain stories, and its name, card texts, boards and art are its own. The racer illustrations were generated with Figma's AI image tool, then cleaned up and framed by the scripts in [`art/cards`](art/cards/README.md). The code was written together with Claude Code. The game shows all this on its [credits page](https://myth-marathon.fly.dev/credits).

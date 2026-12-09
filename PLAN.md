# Myth Marathon — Implementation Plan (draft for review)

> Status: **proposal**. Nothing is built yet. Working title: **Myth Marathon**, a wacky race between creatures of myth and folklore. Everything below can change after your review.

## 1. Goal

An online multiplayer racing board game:

- A **host** creates a room and gets a short **room code** (e.g. `KQ7F`).
- Others **join with the code** and play as **guests** (display name only, no sign-up).
- The server enforces the rules, including a **snake draft** of racers.
- Runs on **AWS**.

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
- Movement caused by an ability (pull, knock-back, drag, Baba Yaga's hop) does **not** trigger pass abilities. Landing triggers fire once per ability move. These two rules prevent infinite loops.
- Every decision has a 20 s timer with a sensible default (decline, or keep the roll).

## 4. AWS: recommendation and why

**Recommended: ECS Fargate + ALB + DynamoDB, defined with AWS CDK (TypeScript).**

This is both easier for a beginner and the better fit for these requirements:

| | Fargate + ALB (recommended) | API Gateway WebSocket + Lambda |
|---|---|---|
| How it works | One Go server process holds live rooms in memory, like on your laptop. | Each message runs a new short-lived function that loads the room from DynamoDB, applies the move and saves it back. |
| Local development | `docker compose up` runs the same thing that runs on AWS. | Needs emulation (SAM/LocalStack); local and cloud behave differently. |
| Timers (draft, decisions, disconnects) | Plain Go timers. | Need Step Functions or EventBridge Scheduler, because a Lambda can't wait 45 s. |
| Debugging | Logs from one process. | Logs scattered across many invocations, plus race conditions on concurrent writes. |
| Cost when idle | About $30–40/month (ALB + one small task). | Close to $0. |

The draft timers, decision prompts and reconnect grace periods are the deciding factor: they are trivial with a long-running server and a major source of complexity with Lambda. The idle cost is the trade-off. To save money, the service can be scaled to 0 tasks when nobody is playing.

**IaC: CDK in TypeScript.** It uses the same language as the frontend, and high-level constructs like `ApplicationLoadBalancedFargateService` create the VPC, load balancer, service and logs in about 20 lines. Terraform is just as good, but it is a separate language to learn.

## 5. Architecture

```
Browser (Next.js, TS)
   │  HTTPS (REST: create/join room)
   │  WSS   (game events)
   ▼
CloudFront ──► S3 (static Next.js export)
   │
   └─► ALB ──► ECS Fargate: Go game server  ──► DynamoDB (room snapshots, TTL)
                                            └─► CloudWatch Logs/metrics
```

- Each room is one goroutine that owns its state. Every change is snapshotted to DynamoDB with a TTL, so rooms survive a deploy or restart.
- v1 runs a single task. Scaling out later means routing by room code.
- CloudFront serves the frontend and proxies `/api/*` and `/ws` to the ALB, so everything is on one domain with no CORS.
- **CI/CD:** GitHub Actions builds the Go image into ECR, runs `next build` and uploads to S3, invalidates CloudFront, and does a rolling ECS deploy. AWS access uses an OIDC role, so there are no long-lived keys.

## 6. Repository layout

```
/web            Next.js (App Router) + TypeScript, Tailwind, Zustand
/server         Go module
  /cmd/server         main: HTTP + WebSocket
  /internal/engine    pure, deterministic rules engine (no I/O)
  /internal/racers    one file per racer
  /internal/room      lobby, seats, timers, broadcast, reconnect
  /internal/store     DynamoDB snapshots (+ in-memory store for dev/tests)
  /internal/protocol  message types (source of truth for TS types)
/infra          CDK app
docker-compose.yml    local: server + DynamoDB Local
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
  - **Client → server:** `start`, `kick`, `draftPick`, `secretPick`, `roll`, `decide`, `rematch`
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
- Race track: SVG track with animated tokens and dice
- Ability prompt dialog
- Event log
- Scoreboard

Racer art: simple emoji/SVG placeholders in v1, with a slot to drop in illustrations later.

## 10. Testing

- **Go:** table tests for each racer, pairwise interaction tests (e.g. Medusa vs. Dracula, Kraken vs. Robin Hood), golden replays from fixed seeds, and a fuzz test that random legal play always finishes a match.
- **Room layer:** WebSocket integration tests with several simulated clients.
- **Web:** Vitest + React Testing Library for components, plus one Playwright end-to-end test where a host and 2 guests play a full match on docker-compose.

## 11. Milestones

1. **Skeleton ✅** — monorepo, docker-compose, create/join room, lobby over WebSocket, reconnect. Rooms are in memory for now (DynamoDB moved to milestone 6). The room page is `/room?code=ABCD` so the site stays a static export.
2. **Race core:** a race with plain racers, scoring, a multi-race match.
3. **Draft:** snake draft, secret pick and reveal.
4. **Abilities:** hook system, the 12 racers, decision prompts, interaction tests.
5. **UI polish:** track animation, event log, timers, mobile layout.
6. **AWS:** CDK stack, CI/CD, domain and TLS, DynamoDB snapshot/restore, alarms.
7. **Stretch:** more racers, bots to fill empty seats, spectators, rematch.

## 12. Still open

- Game name: keep "Myth Marathon"?
- Do you already have a domain name, and which AWS region?
- Track length (30) and points (3/1) are first guesses; they will be tuned through playtesting.

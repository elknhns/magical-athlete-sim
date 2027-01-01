# Tech design: roster v2, boards and the UI redesign

Status: steps 1–5 of §10 and the print export are **implemented**. The "Today" column below is the state before that work. Two things turned out differently: racer behaviour sits together in `server/internal/engine/abilities.go` rather than in one file per racer, and a step that needs a decision is replayed from its start once the player has answered (`step.go`) instead of being split into hooks. Companion to [PLAN.md](../PLAN.md), [roster-v2.md](roster-v2.md) and [boards.md](boards.md); the look comes from the UI design canvas (a private Claude artifact).

## 1. Summary

**Keep the stack.** The Go server with its pure rules engine, the Next.js static site, WebSockets, one Docker image on Fly.io: all of it still fits. Nothing in the new roster, the boards or the UI needs a different language, framework or host.

What changes is **where the game's content lives**. Racers' text, boards and tiles move out of code into shared data files that the server, the web client and a future print export all read. Most of the work is in the engine (new hooks) and in the board renderer (board files instead of hard-coded geometry).

| Area | Today | Proposed |
|---|---|---|
| Rules engine | Go, pure state machine, 12 racers | Same engine, new hooks and racer states (§3) |
| Racer text | In Go code, sent to the client | `content/racers.json`, shared (§2) |
| Boards | One U, hard-coded in `web/src/lib/board.ts` | `content/boards/*.json`, shared (§2) |
| Protocol types | `protocol.ts` kept in sync with Go by hand | Generated from Go with `tygo`, checked in CI (§4) |
| Board rendering | SVG + DOM tokens | Still SVG, drawn from the board file (§5) |
| Animation | `usePlayback` steps through events | Same, plus a small choreography layer for big moments (§5) |
| Frontend framework | Next.js 16 static export, React 19, Tailwind 4 | Unchanged (§6) |
| Hosting | Fly.io, one machine | Unchanged |

## 2. Content as data

A new top-level folder, `content/`, holds everything that describes the game rather than runs it:

```
content/
  racers.json          id, name, pack, families, colour, ability title and text
  boards/
    meadow-run.json    spaces (position, direction, zone, tile), length, art theme
    serpent-path.json
    ...
```

- **The server** embeds `content/` with `go:embed` and checks it at start-up. Racer *behaviour* stays in Go, one file per racer under `server/internal/racers`; the JSON only holds what players read. A test fails if a racer exists in one place and not the other.
- **The web client** imports the same JSON at build time. Ability text on cards, in the draft and in prompts all comes from one place.
- **A print export** (§8) reads it too, so the physical cards can't say something different from the screen.
- Boards are immutable during a race (tiles are permanent), so a board is loaded once and shared by every room that uses it. Race state stores only the board id.

`web/scripts/board-art.ts` already generates the board art from the geometry tokens use. It changes to take a board file as input and to write one art file per board.

## 3. Engine changes

From roster-v2.md and boards.md, grouped by the mechanism they need rather than by racer:

| Mechanism | Needed by | Change |
|---|---|---|
| **Intercept step** | Hermes, Gatotkaca, Ondel-Ondel | Every ability effect aimed at a racer passes through `InterceptEffect`, which can cancel it. Tiles skip this step: they belong to the board. |
| **Suppression** | Cassandra | A `Suppressed` flag checked before the engine calls any of a racer's hooks. Cleared at the start of Cassandra's next turn. |
| **Decisions out of turn** | Echo, Roro Jonggrang | `PendingDecision` can name any player, not only the active one. The room layer already times decisions; these get a short timer (about 8 s). |
| **Roll modifiers on others** | Sphinx, Morpheus, Naga Basuki | `OnAnyRoll` / `ModifyMove` may change another racer's distance and add a trip. The previous roll is kept in race state (Sphinx; also shown in the UI as "last roll"). |
| **Landing redirect** | Kumbakarna | The move resolver checks the final space and can move the racer elsewhere before landing triggers fire. |
| **Would-finish hook** | Roro Jonggrang | `OnWouldFinish` runs before a racer is marked finished. |
| **Group move** | Eris | One ability move that places several racers in a single step and one event. |
| **Elimination** | Charon | An `Eliminated` racer status and the new end-of-race rule. |
| **Path tracing** | Phaethon, tiles | The resolver records every space a move goes through, so "entered a corner" and passing are computed from the same path. Tokens already animate space by space, so this data is useful to the client too. |
| **Tiles** | Boards | The tile on the space where a racer ends its move fires before any passing or landing ability. Tile movement triggers no other tile and no passing abilities. |
| **Laurel scoring** | Boards | Laurel points are added to the match total alongside place points. |

All of these keep the engine pure and deterministic: `Apply(state, action) → (state', events[])` with the seeded RNG in the state. Golden replays from fixed seeds remain the main safety net. Changing Pied Piper, Medusa, Dracula and Sun Wukong will change existing goldens, which is expected and should be reviewed as such.

## 4. Protocol types

PLAN.md says TypeScript types are generated from Go with `tygo`, but `web/src/lib/protocol.ts` says it is kept in sync by hand. PLAN.md also lists Zustand, which `web/package.json` doesn't include. Roster v2 adds many new event and decision types, so drift becomes much more likely.

Proposal: generate `protocol.ts` with `tygo` in a `pnpm gen` script and fail CI when the checked-in file differs from a fresh generation. Fix the Zustand line in PLAN.md to match what the code actually uses.

## 5. Board rendering and animation

**Stay with SVG and DOM tokens, on a grid.** Boards change from the curved track in `board.ts` to square spaces on a grid, one cell per space, with 90° corners. Drawing, token placement and hit areas all come from the cell coordinates, which is simpler than measuring distances along curves.

The alternatives to SVG were a canvas renderer (PixiJS) or a game engine (Phaser). They would help with hundreds of moving sprites or particle effects. This game has at most six tokens on a board of up to about 40 spaces, so SVG is fast enough. SVG also keeps three things canvas would make harder:

- **Accessibility.** The board can carry a text description, and tokens and controls stay real elements a screen reader can reach.
- **One geometry for art and play.** The same board file draws the art and places the tokens, as it does today.
- **Print.** An SVG board can be exported straight to a printable file (§8).

The big moments in the new roster need more choreography than one token walking:

| Moment | What it needs |
|---|---|
| Eris reverses the order | Several tokens moving at once, crossing each other |
| Moon Cow leaps to the leader | An arc, not a walk |
| Arjuna's rain of arrows | A range highlight before the decision, then a volley hitting several tokens |
| Echo copies a roll | A ghost token showing where Echo would land, during someone else's turn |
| Roro Jonggrang stops a finish | A token frozen one space short of the line |

`usePlayback` already turns server events into a timed sequence. Extend it with named animation kinds (walk, arc, group swap, volley) built on the Web Animations API, which the current CSS keyframes can't sequence on their own. Adding a library such as Motion is worth it only if hand-written sequencing gets unwieldy. Every animation keeps the existing reduced-motion rule: tokens jump to their final place.

## 6. Frontend framework

**Keep Next.js with static export.** The site doesn't use server rendering: the Go server serves the exported files, and all game state arrives over WebSockets. Vite + React would be slightly simpler for that shape. But switching buys little, costs a migration, and Next.js is easy for a portfolio reader to recognise. Revisit only if the static export starts fighting the app, for example over dynamic routes.

Tailwind 4 stays. The UI design canvas defines the tokens to add to `globals.css`:

- **Colour:** ink, meadow, action purple, laurel gold, ember, mist, the six track colours and the tile colours, plus the seat ring colours. Board lines use a single black.
- **Type:** Lilita One for display and numbers, Nunito for body.
- **Shape:** thick ink outlines, hard drop shadows, 44 px minimum touch targets.

## 7. UI structure

From the design canvas, the room page keeps one screen per phase. New or changed pieces:

| Component | Change |
|---|---|
| Lobby | Board mode (one board, rotate, random), board picker with shape thumbnails, pack toggles |
| Draft | Two deals of 2 racers per player; everyone's racers on top; a drafted card flies to its player; your queued pick |
| Secret pick | Preview of the next board, with its tile legend |
| Race board | Drawn from the board file; square spaces with 90° corners; tiles that fill their space; one long start space where all tokens stack; 2nd then 1st finish spots; status badges on tokens |
| Decision sheet | Bottom sheet for every decision, own turn or not, with a timer and a preview (Arjuna's range, Echo's ghost landing) |
| Turn strip | Tokens in turn order, with status badges (tripped, cursed, Rising/Falling, used, Echo ready) |
| Results | Podium, laurels earned, match standings with place and laurel points apart |

Every status badge maps to a physical component in roster-v2.md, so the UI and a printed edition show the same state.

## 8. Print export

`node scripts/print.mjs`, run in `web` after a build, makes A4 PDFs in `print/`:

- **Cards:** every card from `art/cards`, 63 × 88 mm, and a player aid with the turn order for each player. It stops if a card says something else than `racers.json`.
- **Boards:** the game's own `BoardArt`, with spaces of 22 mm. A board takes two pages that are glued together.
- **Tokens:** every racer's face, and the markers from [roster-v2.md](roster-v2.md#physical-components).
- **Rules:** the game's own `Rules`, with every racer's fine print, and how to set up on a table.

This is for internal playtesting on paper, which is also a cheap way to tune numbers such as Arjuna's range before coding them.

## 9. Testing

| Layer | Tests |
|---|---|
| Content | Every board file valid (one continuous path, at least 2 corners, zones on every space, no tile on the start or the finish). Every racer present in both `racers.json` and Go. |
| Engine | Table tests per racer, pairwise interaction tests for each ruling in roster-v2.md, golden replays on every board, the existing fuzz test that random legal play always finishes a match. |
| Protocol | Generated `protocol.ts` matches the checked-in file. |
| Web | Vitest + Testing Library for the decision sheet and status badges; Playwright end-to-end match on docker-compose; Playwright screenshots of each board as a visual check. |

## 10. Suggested order of work

1. **Content folder and generated types.** ✅ Move racer text and the current board into `content/`, set up `tygo`. No behaviour change.
2. **Engine mechanisms** ✅ from §3, with tests, then the base-set racer changes and additions.
3. **Boards as data and tiles** ✅, then the three new boards.
4. **UI redesign** ✅ from the design canvas, phase by phase.
5. **Nusantara pack** ✅, behind the pack setting.
6. **Print export** ✅ for paper playtests.

Steps 2 and 3 can run in parallel once step 1 lands, because they touch different parts of the engine.

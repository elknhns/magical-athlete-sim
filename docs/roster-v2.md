# Roster v2

Status: **implemented**. Names and ability texts are in [`content/racers.json`](../content/racers.json), behaviour in `server/internal/engine/abilities.go`.

Four sets:

- **Base set, racers 1–26.** PLAN.md moves every player count to 4 racers / 4 races at about 20 racers, so this set clears that threshold.
- **Nusantara pack, racers 27–39.** Our own first expansion, with figures from Indonesian folklore. It can be switched on per room.
- **Tall Tales pack, racers 40–43 and 56–65.** Figures from stories everywhere. It can be switched on per room too.
- **Norse pack, racers 44–55.** Fate, trips and the end of the world. It can be switched on per room too. More packs are planned in [expansion.md](expansion.md).

Ability text is written in the racer's own voice ("I", "me"), as it would appear on the racer's card.

## Board zones

Some racers use the board's shape: its **straights** and its **corners**. The track is made of square spaces, and a corner is a single space where the track turns 90°. Every board marks its corners; see [boards.md](boards.md). On Meadow Run (the 30-space U):

| Zone | Spaces |
|---|---|
| Start | one long space where every racer stands before the race |
| Start leg (straight) | 1–5 |
| First corner | 6 |
| Bottom straight | 7–23 |
| Second corner | 24 |
| Finish leg (straight) | 25–29 |
| Finish | 2nd spot, then 1st spot at the very end |

Status column: **implemented** (in the game today), **changes v1** (in the game, but its ability changes), **new**.

## Base set (1–26)

| # | Racer | Ability | Trigger type | Status |
|---|---|---|---|---|
| 1 | **Medusa** | *Stone Gaze.* At the start of my turn, I may turn one racer within 2 spaces ahead of me to stone: it trips. | decision, turn start | implemented |
| 2 | **Sun Wukong** | *Cloud Somersault.* Whenever I roll a 6, I roll again and add it to my move, for as long as I keep rolling 6s. | own roll | implemented |
| 3 | **Count Dracula** | *Bat Form.* When I roll a 1 or 2, I may instead fly straight to the space of the nearest racer ahead of me. | decision, roll | implemented |
| 4 | **The Hare** | *Overconfident.* I may keep rolling and add it all up. If a die isn't higher than the last, I fall asleep: no move, and I skip my next turn. | own roll | implemented |
| 5 | **The Tortoise** | *Slow and Steady.* I never roll. I always move exactly 3, or 5 if nobody is behind me when my turn starts. | roll replacement | implemented |
| 6 | **Cyclops** | *Stomp.* After I move, every other racer on my space is knocked back 2. | own landing | implemented |
| 7 | **Robin Hood** | *Rob the Rich.* When I pass anyone, the leader (other than me) moves back 1 and I move forward 1. | own pass | implemented |
| 8 | **Pied Piper** | *Parade.* I move my roll +1 for every racer within 3 spaces behind me when my turn starts. | turn start | implemented |
| 9 | **Headless Horseman** | *Spooky.* Whenever another racer ends its move on my space, or I end my move on its space, it trips. | landing, mine and others' | implemented |
| 10 | **Kraken** | *Tentacles.* When another racer ends its move within 3 spaces ahead of me, I drag it back onto my space. | others' landing | implemented |
| 11 | **Leprechaun** | *Luck o' the Irish.* Once per turn, I may reroll, and I must keep the second roll. | decision, roll | implemented |
| 12 | **Baba Yaga** | *Chicken-Leg Hut.* Whenever another racer rolls a 6, I move 2. | others' roll | implemented |
| 13 | **Loki** | *Shapeshifter's Trick.* After I move, I may swap places with a racer on the space directly ahead of me. | decision, own landing | implemented |
| 14 | **Echo** | *Repeat.* Once per round, when another racer rolls and ends up within 3 spaces of me, I may move its roll instead of rolling on my turn. | decision, others' roll | implemented |
| 15 | **Icarus** | *Too Close to the Sun.* I may roll 2 dice instead of 1. If they add up to 10 or more, I fall and move back 6 instead. | decision, roll | implemented |
| 16 | **Cassandra** | *Curse of Disbelief.* At the start of my turn, I name another racer. Its ability does nothing until my next turn starts. | decision, turn start | implemented |
| 17 | **Hermes** | *Winged Sandals.* Other racers' abilities can't stop me, trip me or move me back. | immunity | implemented |
| 18 | **Pandora** | *The Box.* At the start of my turn, I may make another racer roll a die. On a 1 it trips; on a 6 I move 2. | decision, turn start | implemented |
| 19 | **Achilles** | *Swift-Footed.* I move my roll +1. Whenever another racer ends its move on my space, I trip. | own move + others' landing | implemented |
| 20 | **Atalanta** | *Golden Apples.* I move my roll +1. But if I roll a 1, a golden apple distracts me and I don't move. | own roll | implemented |
| 21 | **Sphinx** | *Riddle.* Whenever another racer rolls the same number as the roll just before it, it doesn't move. | passive, others' roll | implemented |
| 22 | **Morpheus** | *Sleep.* Whenever another racer rolls a 1 on any die, it moves 1, then trips. | passive, others' roll | implemented |
| 23 | **Charon** | *Ferryman.* When I pass exactly one racer, it leaves the race and scores nothing. | own pass, elimination | implemented |
| 24 | **Eris** | *Apple of Discord.* Once per race, instead of rolling, I may flip everyone's order: first swaps with last, second with second-to-last, and so on. | decision, roll replacement, once per race | implemented |
| 25 | **Phaethon** | *Sun Chariot.* Rising: I move my roll +2. Falling: −1 (at least 1). I start Rising, and flip at every corner, even when moved. | own move, board shape | implemented |
| 26 | **Moon Cow** | *Over the Moon.* Once per race, instead of rolling, I may leap straight to the race leader's space. | decision, roll replacement, once per race | implemented |

## Nusantara pack (27–39)

| # | Racer | Ability | Trigger type |
|---|---|---|---|
| 27 | **Kancil** | *Cerdik.* Instead of rolling, I may jump to any racer up to 5 spaces ahead of me. This doesn't count as passing. | decision, roll replacement |
| 28 | **Nyi Roro Kidul** | *Ombak Selatan.* At the start of my turn, every racer behind me moves back 1. | turn start, global |
| 29 | **Gatotkaca** | *Otot Kawat Tulang Besi.* Other racers can't move me back. I move my roll +1 if I'm alone in last place when my turn starts. | immunity + turn start |
| 30 | **Buto Ijo** | *Lapar.* I move +1 for every racer within 3 spaces ahead of me when my turn starts. | turn start |
| 31 | **Malin Kundang** | *Ga Kenal.* I move double my roll if no other racer is within 2 spaces of me when my turn starts. | turn start |
| 32 | **Ondel-Ondel** | *Tolak Bala.* Racers on my space, me included, can't be affected by other racers' abilities. | aura |
| 33 | **Si Kabayan** | *Santai.* I never move more than 3 on my own roll. For every racer that passes me, I move +2 on my next move. | own move + others' pass |
| 34 | **Kumbakarna** | *Raksasa Tidur.* I never share my space. Any other racer on it is placed just ahead of me and trips. | others' landing, own landing, space exclusion |
| 35 | **Kuntilanak** | *Tawa Seram.* A racer that passes me and ends its move within 2 spaces ahead of me trips. | others' pass |
| 36 | **Roro Jonggrang** | *Fajar Palsu.* Once per race, when another racer would finish, I may stop it on the last space before the finish. | decision, others' finish, once per race |
| 37 | **Arjuna** | *Hujan Panah.* Instead of rolling, I may trip every racer up to 5 spaces ahead of me and move 2. Not two turns in a row. | decision, roll replacement |
| 38 | **Naga Basuki** | *Melingkar.* Any other racer whose own move goes through or onto a corner moves 1 less (at least 1). | passive, others' move, board shape |
| 39 | **Tuyul** | *Jari Gaib.* Whenever I end my move on another racer's space, I steal 1 point from its player. | own landing, points |

## Tall Tales pack (40–43 and 56–65)

| # | Racer | Ability | Trigger type |
|---|---|---|---|
| 40 | **Sisyphus** | *Uphill Struggle.* I move my roll plus a bonus, which grows by 1 each move, from 0 up to 3. On a 1 I move back by it instead, and it resets. | own move |
| 41 | **Pegasus** | *Flying Start.* I start the race on the first corner. I move my roll −1 (at least 1). | race start, own move |
| 42 | **Davy Jones** | *Down We Go.* Once per race, before I roll, I may drag a racer 0 to 3 spaces ahead to the start with me. Its player loses 2 points. | decision, turn start, once per race |
| 43 | **Don Quixote** | *Glorious Defeat.* Whenever I trip, I score 1 point. | trip, points |
| 56 | **Cyrano** | *En Garde.* When I'm alone with one racer on a space, I may duel it. The higher roll moves the difference. If I win, it also trips. | landing, dice, trips |
| 57 | **Remora** | *Hitch a Ride.* When another racer on my space moves on its turn, I may ride along. It moves 1 less (at least 1). | decision, others' move |
| 58 | **Munchausen** | *Tall Tale.* I roll in secret and move what I claim. The next player may doubt it: if I lied, I don't move. If not, I move 2 more. | own roll, decision, others' decision |
| 59 | **Mad Hatter** | *One Place On.* When I roll a 1, everyone moves to the space of the racer next ahead, and the leader to the last one's. | own roll, swap |
| 60 | **Paul Bunyan** | *Giant Footprints.* I leave footprints on the last 3 spaces I stood on. Any other racer that ends its move in one trips. | landing, trips |
| 61 | **Captain Ahab** | *White Whale.* Before the race, I name a racer as my whale. The first time I pass it, I score 1 point. | race start, passing, points |
| 62 | **Goldilocks** | *Just Right.* When I roll a 3, I take another turn after this one. | own roll, extra turn |
| 63 | **Cinderella** | *Midnight.* When anyone rolls a 1, the clock strikes. On the 5th strike I score 1 point, and the race ends as it stands. | everyone's rolls, race end, points |
| 64 | **Faust** | *Devil's Bargain.* I start each race with 2 coins. Once per turn, after I roll, I may pay 1 to move 2 more. | decision, own roll |
| 65 | **Springheel** | *Rooftop Leap.* I don't count corners when I move. | own move, board shape |

## Norse pack (44–55)

| # | Racer | Ability | Trigger type |
|---|---|---|---|
| 44 | **Skuld** | *Carve Again.* Once per round, after another racer rolls, I may make it roll again. The second roll counts. | decision, others' rolls |
| 45 | **Fenrir** | *Strain the Chain.* Before I roll, I may strain at my chain: I move my roll +4, but on a 1 I'm out of the race. | decision, own roll, elimination |
| 46 | **Vidar** | *Silent Survivor.* If I haven't finished when the race ends, and nobody still racing is ahead of me, I score 3 points. | race end, points |
| 47 | **Njord** | *Fair or Foul Wind.* At the start of my turn, I choose: every other racer moves 1 ahead, or 1 back. | decision, turn start |
| 48 | **Ratatoskr** | *Gossip.* When another racer ahead of me rolls the same number as my last roll, I swap places with it before it moves. | others' rolls, swap |
| 49 | **Einherji** | *Rise Again.* When I end my move on another racer, or it on me, I trip. Each trip gives me +2 on all my moves for the rest of the race. | landing, trips, own move |
| 50 | **Surtr** | *Ragnarök.* After 5 trips in a race, the world burns: the race ends at once, nobody gets the prizes still open, and I score 3 points. | trips, race end, points |
| 51 | **Valkyrie** | *Chosen for Valhalla.* The prizes for 1st and 2nd place are swapped. If another racer finishes 1st, I score 1 point. | race end, points |
| 52 | **Andvari** | *Cursed Ring.* The ring's bearer moves +2, but loses 1 point when the race ends. I start with it. End a move on the bearer to take it. | landing, own move, points |
| 53 | **Sleipnir** | *Eight Legs.* When I roll a 4, I move 8. | own roll |
| 54 | **Jörmungandr** | *World Serpent.* To walk past me, a racer needs a roll of 4 or more. With less, it stops on my space, or stays there. | others' move, blocking |
| 55 | **Hel** | *Queen of the Fallen.* Whenever another racer trips, I move 3, unless I'm tripped. | others' trips |

Dropped from the first draft: **Minotaur, Phoenix, Timun Mas, Leak.** Their effects needed tiles or markers on the board, and didn't fit the game.

## Design rules

For every racer:

1. The ability comes from the figure's own myth, so it's easy to remember.
2. Each racer either fills a mechanic family the roster doesn't have yet, or gives an existing family a clearly different twist.
3. Every ability is written fresh for this game. Racers are not built by looking for a counterpart to another game's character.
4. Abilities should work all race long. A "once per race" ability is allowed only when its one moment is chaotic enough to swing the whole race, because the racer plays like a plain pawn the rest of the time. Keep these rare: about 1 in 10 racers per set.
5. Every piece of state an ability needs must be visible on the table, so the racer also works in a physical edition. See Physical components.

## Mechanic families

| Family | Racers |
|---|---|
| Trips others | Medusa, Headless Horseman, Pandora, Morpheus, Kumbakarna, Kuntilanak, Arjuna |
| Reacts to others' rolls | Baba Yaga, Echo, Sphinx, Morpheus, Skuld, Ratatoskr |
| Reacts to trips | Einherji, Surtr, Hel |
| Changes how a race ends or pays | Vidar, Surtr, Valkyrie, Andvari |
| Passive rule for everyone | Sphinx, Morpheus, Naga Basuki |
| Replaces or changes the roll | Tortoise, Dracula, Icarus, Leprechaun, Sun Wukong, Kancil, Si Kabayan, Fenrir, Sleipnir, Hare |
| Bonus with a catch | Sisyphus, Achilles, Atalanta |
| Bonus on passing | Robin Hood |
| Pulls or pushes others | Kraken, Cyclops, Nyi Roro Kidul, Njord |
| Swaps places | Loki, Ratatoskr |
| Blocks the way | Jörmungandr |
| Shuts off abilities | Cassandra |
| Immunity or protection | Hermes, Gatotkaca, Ondel-Ondel |
| Space exclusion | Kumbakarna |
| Elimination | Charon, Fenrir (himself) |
| Depends on where others are | Pied Piper, Buto Ijo, Malin Kundang |
| Once-per-race chaos | Eris, Moon Cow, Roro Jonggrang |
| Uses the board's shape | Phaethon, Naga Basuki |

## Physical components

What each racer needs on the table in a physical edition. Racers not listed need nothing beyond their figure and card.

| Component | Used by | How |
|---|---|---|
| **Trip marker** (shared) | Medusa, Headless Horseman, Pandora, Achilles, Morpheus, Kumbakarna, Kuntilanak, Arjuna, Trip tiles | Put it on a tripped racer; remove it when that racer's skipped turn ends. |
| **Flipped racer card** | Eris, Moon Cow, Roro Jonggrang, Davy Jones | Turn the card face down once the once-per-race ability is used. |
| **Two-sided racer card** | Phaethon | Rising on one side, Falling on the other; flip it each time he reaches a corner or is moved back over one. If in doubt, count the corners from the start: even is Rising, odd is Falling. |
| **Curse token** | Cassandra | Put it on the named racer; take it back at the start of her next turn. |
| **Echo token** | Echo | Flip it to "used" when she moves; flip it back when the turn after hers starts. |
| **+1 tokens** | Si Kabayan, Sisyphus | Si Kabayan takes two each time a racer passes him, and spends them all on his next move. Sisyphus takes one after each of his moves, up to 3, and puts them all back on a 1. |
| **Last die left showing** | Sphinx | House rule for everyone: leave your die on the table until the next racer rolls, so the previous roll is always visible. |
| **Point tokens** | Don Quixote, Tuyul, a player who loses points to Tuyul or Davy Jones | Put them on the racer's card and add them up at the end of the race. |
| **+2 tokens** | Einherji | Take one each time he trips; they stay for the whole race. |
| **Trip counter** | Surtr | Count to 5 on his card, one for each trip. |
| **The ring** | Andvari | Lay it on the bearer's card. |
| **His last die** | Ratatoskr | Leave it on his card until he rolls again. |
| **Carve token** | Skuld | Flip it when she carves, and back when her turn ends. |
| **Off-board area** | Charon, Fenrir | A ferried racer is taken off the board. |
| **Score track** | Everyone | Already needed for race points; laurel points go on it too. |

## What the engine needs

| Need | Racers | Change |
|---|---|---|
| Changing or cancelling an effect aimed at a racer | Hermes, Gatotkaca, Ondel-Ondel | One `InterceptEffect` step that runs before any ability touches a racer and can cancel the effect. |
| Turning a racer's ability off | Cassandra | A `Suppressed` flag on the racer, checked before the engine calls any of its hooks. |
| Decisions outside your own turn | Echo, Roro Jonggrang | The engine may pause in the middle of another racer's turn for a decision. Echo needs a "used this round" flag. Use a short timer (about 8 s) so the game doesn't stall. |
| Changing another racer's move from its roll | Sphinx, Morpheus | `OnAnyRoll` may change the moving racer's distance and add a trip. Sphinx needs the previous roll kept in the race state. |
| Redirecting a landing | Kumbakarna | The move resolver checks the final space and can move the racer elsewhere before landing triggers fire. |
| Stopping a finish | Roro Jonggrang | An `OnWouldFinish` hook that runs before a racer is marked finished and can change where it ends up. |
| Moving many racers at once | Eris | One ability move that places several racers in a single step, shown to clients as one event. |
| Removing a racer from the race | Charon | An `Eliminated` racer status, a new end-of-race rule, and an event the clients can animate. |
| Board zones in the rules | Phaethon, Naga Basuki | The server reads each space's zone from the board file. Boards become shared data; see [boards.md §6](boards.md#6-what-had-to-change). |
| Turning expansions on and off | Nusantara pack | Racers carry a `Pack` field. The room settings pick which packs go into the draft pool. |

## Rulings

- **What "roll" means.** For Baba Yaga, a roll is the final number a racer rolls for its move: after Leprechaun's reroll, and including Sun Wukong's and the Hare's extra dice, but before modifiers like Achilles' +1. Morpheus looks at every die. Pandora's forced roll counts only for Baba Yaga; the player she picks throws that die.
- **Echo's round.** It runs from the start of the turn after Echo's to the end of Echo's own turn.
- **The last roll is one die.** For Echo and the Sphinx only one die counts, the one left on the table. Of Icarus's two dice that is the higher. Sun Wukong throws one at a time: the Sphinx compares his first die with the last roll, and his last die is what stays. When the Sphinx stops him he still throws until he rolls no 6, but doesn't move.
- **Echo goes last.** She is asked once the racer that rolled has made its whole move, tile and landing abilities included, and she moves the full number on the die, not what the racer made of it. So it can finish before her, and if that ends the race she doesn't move.
- **Echo hears 3 spaces, both ways,** counted from where the racer that rolled ends its turn's move. A racer that just finished counts too.
- **Echo and roll effects.** A repeat isn't a roll, so Sphinx, Morpheus and Baba Yaga don't react to it. When she rolls on her own turn, they do.
- **Cassandra on passive racers.** Naming Sphinx or Morpheus switches their rule off for everyone until Cassandra's next turn.
- **Eris and protected racers.** Hermes, Gatotkaca (if the swap would move him back) and racers on Ondel-Ondel's space stay where they are and are left out of the reversal. The reversal triggers no pass or landing abilities, only tiles. Eris always takes part, even from Ondel-Ondel's space.
- **Roro Jonggrang vs. Hermes.** Hermes can't be stopped, so she can't use her ability on him.
- **Charon's passenger.** His own move has to pass exactly one racer still in the race, wherever it stands: two or more, even on one space, and he takes nobody. Landing on a racer's space isn't passing it, and leaving a space he shared isn't either.
- **Race end with Charon.** The race ends when two racers have finished, or when no unfinished racer is left (or only the Tortoise, stuck in front of a roll check). If only one racer finishes, nobody scores 2nd place.
- **Ondel-Ondel vs. Nyi Roro Kidul's tide.** The aura wins: racers on Ondel-Ondel's space don't move back.
- **Landing on Kumbakarna.** If a tile on his space blows the racer away, he sleeps on. Otherwise he wakes, and the racer is placed just ahead of him, trips, and sets off what it lands on, tile included.
- **Kumbakarna landing on others.** Any move that ends on an occupied space counts, including moves caused by abilities or tiles. Each racer there moves to the space just ahead of him, trips, and sets off what it lands on, tile included. If that space is the finish, it finishes and doesn't trip. Nothing happens on the start space.
- **Nobody ever shares Kumbakarna's space**, except the start. It's a rule about the space, not a power aimed at a racer, so protection doesn't keep anyone there: Ondel-Ondel, their companions and Hermes are placed ahead too, and only the trip doesn't work on them. It also goes for racers that didn't land, after Eris's flip. While Cassandra's curse is on him he shares like anyone else, and when it ends, the others are bumped at once. Roro Jonggrang can't stop a racer before the finish if he sleeps there. If the tile ahead would bring a racer straight back, that goes round once, and then the racer stays on that tile.
- **Kumbakarna on a crossing.** He is on both ways at once, so he bumps racers of either way. Each goes one space ahead on its own way. A red light right ahead of him doesn't stop that: the racer ends up on it, tripped, and is knocked on when the light turns red again.
- **Hermes vs. Kumbakarna.** Hermes is still placed ahead of Kumbakarna, because that isn't a stop or a move back, but he doesn't trip.
- **Loki swapping with Gatotkaca or Hermes.** The swap would move them back, so it can't be chosen.
- **Dracula flying to Kumbakarna.** He is placed just ahead of Kumbakarna and trips.
- **What a corner is.** A corner is one space where the track turns, as marked on the board. Naga Basuki's effect covers every corner on the board, wherever he is. A move that goes through two corners still loses only 1. Movement caused by abilities or tiles isn't affected. Check the move at its full length first; if it would go through or onto a corner, it is then 1 shorter, even if the shorter move stops before the corner.
- **Moon Cow's leap.** It's a roll replacement, so it counts as her main move: she passes the racers between her space and the leader's, and the tile and landing abilities on that space work as normal. She can't use it while she is the leader.
- **Phaethon's flip.** His direction follows his space: Rising with an even number of corners reached, Falling with an odd number. A corner counts as reached once he stands on it. It doesn't matter what moved him, so pushes, pulls, swaps and tiles count too, and being moved back off or over a corner flips him back. Cassandra's curse stops his roll bonus, but not the flip.
- **Arjuna's range.** "Within 5 spaces ahead" means spaces 1 to 5 ahead of him, not his own space. If no racer is in range, he must roll. Range 5 is a starting value to tune in playtests.
- **Atalanta vs. Morpheus.** When Atalanta rolls a 1, she doesn't move and still trips from Morpheus.
- **The Horseman's scare.** Any move counts, including moves caused by abilities or tiles. Every other racer on the shared space trips. It doesn't work on the start space or the finish spots. If he lands on Achilles, both rules trip Achilles, once.
- **Tiles come first.** Whenever a racer ends a move, its tile goes off before any racer's ability. Passing and landing abilities then count from where the tile leaves it: blown out of the Kraken's or Kuntilanak's reach, it is safe. Racers it passed on its way still count as passed.
- **Tiles and immunity.** Tiles belong to the board, so Hermes, Gatotkaca and Ondel-Ondel's aura don't protect against them.
- **What a total roll is.** Sun Wukong's extra dice and Icarus's two dice count together as one roll. Baba Yaga reacts only when that total is 6.
- **The Hare's dice** add up to one roll, and Sun Wukong's rules go for them too: the Sphinx compares the first with the last roll, the last one stays on the table, and Morpheus looks at each. Falling asleep isn't a trip, so Hel, Surtr and Ondel-Ondel don't react to it. If one of the dice is a 1 while Morpheus races, he trips as well, and the same skipped turn ends both. Cassandra's curse doesn't wake him. Skuld can't make him roll again once he sleeps; before that, he starts over with one die.
- **Robin Hood robs once per move**, however many racers he passes. The leader is whoever is furthest ahead apart from him, whether or not he passed it. If that racer can't be moved back, he still moves forward 1.
- **Morpheus.** Any single die showing a 1 counts: one of Icarus's two dice, or an extra die of Sun Wukong's. The racer moves exactly 1, whatever the total, so Dracula can't fly on a 1 while Morpheus is racing.
- **The start space.** Landing abilities do nothing there, except that the Kraken can still drag a racer back onto it.
- **The Kraken drags a racer once per move**, so two abilities can't pull the same racer to and fro. If he drags it onto a tile that blows it on, it stays where the tile leaves it.
- **Eris's flip** sets off tiles: every racer it moves gets the tile it ends on, Eris first, then in turn order; then come the landing abilities on racers that a tile moved. A racer that keeps its space gets nothing.
- **Hermes** can't be ferried by Charon or stopped by the Sphinx.
- **Leaps, flights and swaps** aren't the racer walking, so Naga Basuki doesn't slow them.
- **Tripping before the roll.** A racer that trips during its own turn but before it rolls loses that roll, and the trip is then over. Only Pandora can: her box may move her onto a trip tile, Kumbakarna or the Horseman.
- **Tripped racers stay down.** A tripped racer misses its next turn, and until then its own ability doesn't move it on others' turns either (Baba Yaga, Echo). Others' abilities and tiles can still move it.
- **Echo.** Her repeat is a move of her own. If she trips after repeating a roll, her spent turn doesn't count as the missed one: she misses the turn after it. If she hasn't repeated a roll by her own turn, she rolls like anyone else.
- **A ferried racer loses the laurels** it picked up in that race.
- **Cassandra's curse** also ends when she finishes or leaves the race.
- **Arjuna** can't shoot two turns in a row. The 2 spaces he moves are a move of his own: he passes, lands and sets off tiles, and Naga Basuki slows him.
- **Points on a card** (Don Quixote, Tuyul) count at the end of the race. A racer that is taken out of the race loses them, as it does its laurels, but what its player lost to Tuyul or Davy Jones stays gone. Nobody's total goes below 0.
- **Tuyul** robs a player that has a point, from this race or an earlier one. If nobody on the space has one, he gets nothing. He does it every time his own move ends there, and with several racers there he robs the player with the most points.
- **Sisyphus** gains his +1 only by moving his own roll. If the Sphinx or Morpheus stops it, or Cassandra has cursed him, the bonus stays as it is. Rolling back on a 1 is a move of his own ability: tiles and landing abilities go off where he ends. Without a bonus he stays where he is.
- **Pegasus** is placed on the corner before anyone moves. Neither its tile nor other racers' abilities react to that.
- **Davy Jones** can't choose a racer that is protected (Hermes, Gatotkaca, Ondel-Ondel's space), and nobody can be dragged from the start. He still rolls on that turn. The 2 points come from this race or an earlier one and go to nobody; a player with fewer loses what there is.
- **Don Quixote** has no limit, and it doesn't matter what trips him. Being moved back is worth nothing.
- **Trips** count from whatever caused them: tiles, red lights and abilities. A racer that is down already can't trip again. Hel, Surtr and the Einherji all go by this.
- **No racer that gains from tripping may trip by choice**: falling on the first turn would always be best. The Einherji only trips through a fight or something else.
- **Hel** moves once the move, or the start of a turn, that made racers trip is over: 3 for each of them. She doesn't while she is down or cursed.
- **The Einherji's fight** comes after the tile and the other landing abilities. Not on the start space, not while he is down, and not on Ondel-Ondel's space. Cassandra's curse stops his fights and his +2, and trips under it add nothing.
- **Surtr's count** runs while he is still racing, and goes on while he is cursed; then the race ends as soon as the curse does. Finished racers keep their prizes, and open places go to nobody.
- **Vidar** scores when the race ends for whatever reason, Surtr included. A tie for the lead of those still racing counts.
- **Valkyrie.** The prizes are swapped from the start to the end, even if she is cursed or out of the race. With one finisher, that one gets the prize for 2nd.
- **Skuld and Leprechaun.** His own reroll comes first, then hers. Everything that looks at a roll sees only the last one. Her round is like Echo's: it runs until the end of her own turn.
- **Fenrir's 1** is the die itself, after Skuld's reroll. He leaves the race like Charon's passenger does, and loses his laurels.
- **Ratatoskr** has no choice about it. He swaps only with a racer ahead of him that can be moved back. Like Loki's, the swap sets off tiles and landing abilities, and then the other racer moves its roll, unless it finished, left the race or the race is over. Echo's repeat isn't a roll. Where only one die counts, it's the one the Sphinx looks at.
- **Andvari's ring** goes to a racer that ends any move on its bearer, except on the start space or Ondel-Ondel's. A bearer that ends its own move on somebody keeps it. If the bearer leaves the race, it goes back to Andvari, or is lost if he has left too. While he is cursed it does nothing and doesn't change hands. A bearer that finishes keeps the ring and the loss.
- **Sleipnir** looks at the die, before anything is added.
- **Jörmungandr** works like the roll check on Mountain Pass, only he moves. A racer on his space needs the roll to leave it ahead. The Tortoise never rolls, so it never walks past; that can't last for ever, as he keeps moving himself. He doesn't block on the start, leaps go over him, Hermes walks past, and pushes and tiles don't ask for a roll.
- **Njord's wind** has to blow one way or the other. It can't move Hermes or Gatotkaca back, nor anyone on Ondel-Ondel's space, and it can carry a racer over the finish.
- **Gatotkaca** needs to be *alone* in last place for his bonus. The Tortoise only needs nobody behind it, so a tie counts, and so does the start of the race.

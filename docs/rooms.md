# How rooms and matches behave

The details: seats, timers, disconnects, bots and scoring. The short version is in the [README](../README.md).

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
- The rules for how abilities interact are in [docs/roster-v2.md](roster-v2.md#rulings) and at the top of `server/internal/engine/turn.go`. When everyone the game is waiting on is disconnected, it acts for them after 2 s, so the game never stalls. The results screen moves on to the next race after 15 s, or when the host clicks.
- After the match the host can take everyone back to the lobby for a rematch.
- Each guest's seat token lives in `localStorage`, so a refresh rejoins the same seat. Opening the room in a second tab takes over the seat from the first tab.
- In the lobby, a seat is released if its player stays disconnected for 60 s. After the game starts, seats are kept.
- If the host leaves, a connected player becomes host. A room with nobody connected for 30 minutes is deleted.
- Rooms live in memory. With `DATA_DIR` set they're saved to disk every 30 s and on shutdown, and restored on start: players' tabs reconnect on their own, and restored games wait 30 s for players before the server plays for them.

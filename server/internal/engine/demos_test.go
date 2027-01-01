package engine

import (
	"bytes"
	"encoding/json"
	"os"
	"slices"
	"strings"
	"testing"

	"github.com/mythmarathon/content"
)

// The little films in the rules that show what every racer and tile does:
// short stretches of a race, played by the real engine with dice and answers
// that are set here. The web app plays them on its own board.
//
//	DEMOS=write go test -run TestDemos ./internal/engine
//
// writes them. Without DEMOS the test checks that they are up to date, so a
// film can't show an ability that has changed since.

const demosFile = "../../../web/src/lib/gen/demos.json"

// demo is one film. It goes on until its dice are used up, and at least turns
// turns have been taken.
type demo struct {
	id      string // a racer's, or a tile's
	board   string // Meadow Run if empty
	runners []at   // in turn order
	dice    []int
	answers string // to the prompts, in order: "yes", "no", or the racer to pick
	turns   int
	before  func(*State)
	// Events that have to be in it: "type racer", so that a film keeps showing what it is for.
	shows []string
}

type demoStep struct {
	Events  []Event   `json:"events"`
	Runners []Runner  `json:"runners"` // after them
	Active  string    `json:"active"`
	Lights  bool      `json:"switched,omitempty"`
	Ask     *Decision `json:"ask,omitempty"`    // the prompt that comes up then
	Answer  *Answer   `json:"answer,omitempty"` // and what its player says
}

type demoFilm struct {
	Board    string     `json:"board"`
	Runners  []Runner   `json:"runners"`
	Switched bool       `json:"switched,omitempty"`
	Steps    []demoStep `json:"steps"`
}

func film(t *testing.T, d demo) demoFilm {
	t.Helper()
	s := &State{Config: DefaultConfig(), Settings: DefaultSettings(), Phase: PhaseRacing, TotalRaces: 1, Picks: []Pick{}, Results: []RaceResult{}, dice: d.dice}
	s.RNG = []byte("pcg:0123456789abcdef")
	s.Race.Number, s.Race.Board = 1, d.board
	if d.board == "" {
		s.Race.Board = "meadow-run"
	}
	for i, r := range d.runners {
		id := string(rune('a' + i))
		s.Players = append(s.Players, Player{ID: id, Score: 3, Racers: []string{r.racer}, Used: []string{r.racer}})
		s.Race.Runners = append(s.Race.Runners, Runner{RacerID: r.racer, PlayerID: id, Pos: r.pos})
	}
	if d.before != nil {
		d.before(s)
	}
	out := demoFilm{Board: s.Race.Board, Runners: slices.Clone(s.Race.Runners), Switched: s.Race.Switched}
	add := func(ev []Event) {
		ev = slices.DeleteFunc(append([]Event{}, ev...), func(e Event) bool { return e.Type == EvRaceEnded || e.Type == EvMatchEnded })
		step := demoStep{Events: ev, Runners: slices.Clone(s.Race.Runners), Lights: s.Race.Switched}
		if a := s.Active(); a != nil {
			step.Active = a.RacerID
		}
		out.Steps = append(out.Steps, step)
	}
	var ev []Event
	for i := range s.Race.Runners {
		if d.runners[i].pos == 0 {
			ev = append(ev, s.setOff(&s.Race.Runners[i])...)
		}
	}
	add(append(ev, s.play(s.newStep(StepStart))...))
	answers := strings.Fields(d.answers)
	turns := 0
	for s.Phase == PhaseRacing {
		if p := s.Race.Decision; p != nil {
			if len(answers) == 0 {
				break
			}
			a := Answer{Use: answers[0] != "no"}
			if p.Choose && a.Use {
				a.Target = answers[0]
			}
			answers = answers[1:]
			last := &out.Steps[len(out.Steps)-1]
			last.Ask, last.Answer = p, &a
			ev, err := s.Decide(p.PlayerID, a.Use, a.Target, 0)
			if err != nil {
				t.Fatalf("%s: %v at %+v", d.id, err, p)
			}
			add(ev)
			continue
		}
		if len(s.dice) == 0 && turns >= d.turns {
			break
		}
		if len(s.dice) == 0 && s.Active().RacerID != "tortoise" {
			t.Fatalf("%s: no dice left for %s", d.id, s.Active().RacerID)
		}
		add(roll(t, s))
		turns++
	}
	if len(answers) > 0 || len(s.dice) > 0 {
		t.Errorf("%s: left over: answers %v, dice %v", d.id, answers, s.dice)
	}
	var seen []string
	for _, step := range out.Steps {
		for _, e := range step.Events {
			seen = append(seen, string(e.Type)+" "+e.RacerID)
		}
	}
	for _, want := range d.shows {
		i := slices.Index(seen, want)
		if i < 0 {
			t.Errorf("%s: doesn't show %q (or not often enough): %v", d.id, want, seen)
			continue
		}
		seen = slices.Delete(seen, i, i+1)
	}
	return out
}

// Roro Jonggrang, Vidar, Sun Wukong, Sleipnir and Baba Yaga keep them company:
// away from the finish, a 6 and a 4 they just run.
var demos = []demo{
	{id: "medusa", runners: []at{{"medusa", 11}, {"wukong", 13}, {"sleipnir", 12}}, dice: []int{3, 2}, answers: "wukong",
		shows: []string{"ability medusa", "tripped wukong", "skipped wukong"}},
	{id: "wukong", runners: []at{{"wukong", 10}, {"jonggrang", 12}}, dice: []int{6, 6, 1, 3, 2}, answers: "yes yes",
		shows: []string{"ability wukong", "ability wukong"}},
	{id: "dracula", runners: []at{{"dracula", 11}, {"jonggrang", 15}, {"wukong", 17}}, dice: []int{2, 2, 1, 3}, answers: "yes",
		shows: []string{"ability dracula"}},
	{id: "hare", runners: []at{{"hare", 10}, {"tortoise", 10}}, dice: []int{2, 5, 4, 3}, answers: "yes no yes", turns: 4,
		shows: []string{"rolled hare", "rolled hare", "rolled hare", "rolled hare", "slept hare", "skipped hare"}},
	{id: "tortoise", runners: []at{{"tortoise", 10}, {"wukong", 12}}, dice: []int{2, 3},
		shows: []string{"ability tortoise", "ability tortoise"}},
	{id: "cyclops", runners: []at{{"cyclops", 12}, {"jonggrang", 15}, {"wukong", 15}}, dice: []int{3, 2, 3, 1},
		shows: []string{"ability cyclops", "moved jonggrang", "moved jonggrang", "moved wukong", "moved wukong"}},
	{id: "robin", runners: []at{{"robin", 11}, {"jonggrang", 13}, {"wukong", 18}}, dice: []int{4, 2, 2, 2},
		shows: []string{"ability robin", "moved wukong", "moved wukong", "moved robin", "moved robin"}},
	{id: "piper", runners: []at{{"piper", 14}, {"jonggrang", 12}, {"wukong", 13}}, dice: []int{2, 3, 1, 1},
		shows: []string{"ability piper", "ability piper"}},
	{id: "horseman", runners: []at{{"horseman", 11}, {"jonggrang", 13}, {"wukong", 12}}, dice: []int{2, 1, 3, 2},
		shows: []string{"tripped jonggrang", "tripped wukong", "skipped jonggrang", "skipped wukong"}},
	{id: "kraken", runners: []at{{"kraken", 11}, {"jonggrang", 10}, {"wukong", 16}}, dice: []int{1, 4, 1},
		shows: []string{"ability kraken", "moved jonggrang", "moved jonggrang"}},
	{id: "leprechaun", runners: []at{{"leprechaun", 11}, {"jonggrang", 12}}, dice: []int{1, 5, 3, 3}, answers: "yes no",
		shows: []string{"ability leprechaun", "rolled leprechaun", "rolled leprechaun", "rolled leprechaun"}},
	{id: "babayaga", runners: []at{{"babayaga", 11}, {"jonggrang", 10}, {"vidar", 12}}, dice: []int{2, 6, 3},
		shows: []string{"ability babayaga", "moved babayaga", "moved babayaga"}},
	{id: "loki", runners: []at{{"loki", 11}, {"jonggrang", 14}}, dice: []int{2, 3}, answers: "jonggrang",
		shows: []string{"ability loki", "swapped loki"}},
	{id: "echo", runners: []at{{"jonggrang", 12}, {"echo", 11}}, dice: []int{2, 5, 2}, answers: "yes",
		shows: []string{"ability echo", "skipped echo", "rolled echo"}},
	{id: "icarus", runners: []at{{"icarus", 10}, {"jonggrang", 13}}, dice: []int{3, 5, 2, 5, 6, 3}, answers: "yes yes",
		shows: []string{"ability icarus", "moved icarus", "moved icarus"}},
	{id: "cassandra", runners: []at{{"cassandra", 11}, {"kraken", 12}, {"jonggrang", 10}}, dice: []int{3, 1, 4}, answers: "kraken",
		shows: []string{"ability cassandra", "moved cassandra", "moved jonggrang"}},
	{id: "hermes", runners: []at{{"hermes", 11}, {"kraken", 12}, {"horseman", 14}}, dice: []int{3, 1, 3},
		shows: []string{"blocked hermes", "blocked hermes"}},
	{id: "pandora", runners: []at{{"pandora", 11}, {"jonggrang", 14}, {"vidar", 12}}, dice: []int{1, 2, 3, 6, 2}, answers: "jonggrang yes vidar yes",
		shows: []string{"tripped jonggrang", "ability pandora", "ability pandora"}},
	{id: "achilles", runners: []at{{"achilles", 11}, {"jonggrang", 12}}, dice: []int{2, 2, 3, 1},
		shows: []string{"ability achilles", "ability achilles", "tripped achilles", "skipped achilles"}, turns: 3},
	{id: "atalanta", runners: []at{{"atalanta", 11}, {"jonggrang", 12}}, dice: []int{3, 2, 1, 3},
		shows: []string{"ability atalanta", "ability atalanta"}},
	{id: "sphinx", runners: []at{{"jonggrang", 11}, {"vidar", 12}, {"sphinx", 14}}, dice: []int{3, 3, 2, 4},
		shows: []string{"ability sphinx"}},
	{id: "morpheus", runners: []at{{"jonggrang", 11}, {"morpheus", 13}}, dice: []int{1, 2, 3},
		shows: []string{"ability morpheus", "moved jonggrang", "tripped jonggrang", "skipped jonggrang"}},
	{id: "charon", runners: []at{{"charon", 11}, {"wukong", 16}, {"jonggrang", 12}, {"vidar", 13}}, dice: []int{4, 1, 1, 1, 3},
		shows: []string{"ability charon", "ferried wukong"}},
	{id: "eris", runners: []at{{"eris", 11}, {"jonggrang", 18}, {"wukong", 15}, {"vidar", 13}}, dice: []int{2, 2, 2, 1}, answers: "yes",
		shows: []string{"ability eris", "swapped eris", "rolled eris"}},
	{id: "phaethon", board: "serpent-path", runners: []at{{"phaethon", 5}, {"jonggrang", 6}}, dice: []int{2, 2, 4, 3, 2},
		shows: []string{"flipped phaethon", "flipped phaethon", "ability phaethon", "ability phaethon", "ability phaethon"}},
	{id: "hanuman", runners: []at{{"hanuman", 11}, {"jonggrang", 17}}, dice: []int{2, 1}, answers: "yes",
		shows: []string{"ability hanuman", "rolled hanuman"}},
	{id: "kancil", runners: []at{{"kancil", 11}, {"jonggrang", 14}, {"vidar", 16}}, dice: []int{2, 2, 3}, answers: "vidar no",
		shows: []string{"ability kancil", "rolled kancil"}},
	{id: "kidul", runners: []at{{"kidul", 15}, {"jonggrang", 12}, {"vidar", 13}, {"wukong", 17}}, dice: []int{2, 3, 2, 1},
		shows: []string{"ability kidul", "ability kidul"}},
	{id: "gatotkaca", runners: []at{{"gatotkaca", 11}, {"cyclops", 12}, {"jonggrang", 13}}, dice: []int{2, 2, 3},
		shows: []string{"ability gatotkaca", "blocked gatotkaca"}},
	{id: "butoijo", runners: []at{{"butoijo", 11}, {"jonggrang", 13}, {"vidar", 14}}, dice: []int{2, 1, 1, 3},
		shows: []string{"ability butoijo", "rolled butoijo", "rolled butoijo"}},
	{id: "garuda", runners: []at{{"garuda", 11}, {"jonggrang", 14}}, dice: []int{2, 2, 3},
		shows: []string{"ability garuda", "rolled garuda", "rolled garuda"}},
	{id: "barong", runners: []at{{"cyclops", 12}, {"jonggrang", 14}, {"barong", 14}}, dice: []int{2, 2, 3, 2},
		shows: []string{"blocked barong", "blocked barong", "moved jonggrang", "moved jonggrang"}},
	{id: "kabayan", runners: []at{{"kabayan", 11}, {"jonggrang", 12}, {"vidar", 13}}, dice: []int{5, 3, 2, 1},
		shows: []string{"ability kabayan", "ability kabayan", "ability kabayan", "ability kabayan"}},
	{id: "kumbakarna", runners: []at{{"jonggrang", 11}, {"kumbakarna", 13}, {"vidar", 16}}, dice: []int{2, 3, 2},
		shows: []string{"tripped jonggrang", "tripped vidar", "skipped jonggrang", "skipped vidar"}},
	{id: "kuntilanak", runners: []at{{"jonggrang", 12}, {"vidar", 11}, {"kuntilanak", 13}}, dice: []int{2, 5, 2},
		shows: []string{"ability kuntilanak", "tripped jonggrang", "skipped jonggrang"}},
	{id: "jonggrang", board: "serpent-path", runners: []at{{"wukong", 31}, {"jonggrang", 27}, {"vidar", 29}}, dice: []int{3, 2, 2, 1}, answers: "yes",
		shows: []string{"ability jonggrang", "finished wukong"}},
	{id: "arjuna", runners: []at{{"arjuna", 11}, {"jonggrang", 13}, {"vidar", 15}}, dice: []int{3, 2, 2}, answers: "yes",
		shows: []string{"ability arjuna", "tripped jonggrang", "tripped vidar", "rolled arjuna"}},
	{id: "naga", board: "serpent-path", runners: []at{{"jonggrang", 6}, {"naga", 10}}, dice: []int{4, 3, 3},
		shows: []string{"ability naga", "ability naga"}},
	{id: "tuyul", runners: []at{{"tuyul", 11}, {"jonggrang", 14}}, dice: []int{3, 2, 2},
		shows: []string{"ability tuyul", "ability tuyul"}},
	{id: "sisyphus", runners: []at{{"sisyphus", 10}, {"jonggrang", 11}}, dice: []int{2, 1, 2, 1, 2, 1, 1},
		shows: []string{"ability sisyphus", "ability sisyphus", "ability sisyphus"}},
	{id: "pegasus", board: "serpent-path", runners: []at{{"pegasus", 0}, {"jonggrang", 0}}, dice: []int{4, 4, 1},
		shows: []string{"ability pegasus", "ability pegasus", "rolled pegasus", "rolled pegasus"}},
	{id: "davyjones", board: "serpent-path", runners: []at{{"davyjones", 4}, {"jonggrang", 7}, {"vidar", 4}}, dice: []int{3, 4, 2}, answers: "jonggrang",
		shows: []string{"ability davyjones", "moved jonggrang", "moved davyjones"}},
	{id: "quixote", runners: []at{{"quixote", 11}, {"horseman", 14}}, dice: []int{3, 2, 2, 1},
		shows: []string{"tripped quixote", "ability quixote", "skipped quixote"}},
	{id: "skuld", runners: []at{{"jonggrang", 11}, {"skuld", 12}}, dice: []int{6, 2, 3, 3}, answers: "yes no",
		shows: []string{"ability skuld", "rolled jonggrang", "rolled jonggrang", "rolled jonggrang"}},
	{id: "fenrir", runners: []at{{"fenrir", 10}, {"jonggrang", 12}}, dice: []int{3, 2, 1}, answers: "yes yes",
		shows: []string{"ability fenrir", "ability fenrir", "ferried fenrir"}},
	{id: "vidar", board: "serpent-path", runners: []at{{"wukong", 31}, {"babayaga", 33}, {"vidar", 32}, {"sleipnir", 28}}, dice: []int{3, 1},
		shows: []string{"finished wukong", "finished babayaga", "ability vidar"}},
	{id: "njord", runners: []at{{"njord", 14}, {"jonggrang", 12}, {"vidar", 16}}, dice: []int{2, 3, 2, 2}, answers: "yes no",
		shows: []string{"ability njord", "ability njord"}},
	{id: "ratatoskr", runners: []at{{"ratatoskr", 11}, {"jonggrang", 15}}, dice: []int{2, 2, 3, 1},
		shows: []string{"ability ratatoskr", "swapped ratatoskr"}},
	{id: "einherji", runners: []at{{"einherji", 11}, {"jonggrang", 10}}, dice: []int{1, 2, 3, 1},
		shows: []string{"tripped einherji", "skipped einherji", "ability einherji", "tripped einherji"}},
	{id: "surtr", runners: []at{{"jonggrang", 12}, {"horseman", 15}, {"surtr", 13}, {"wukong", 17}}, dice: []int{3, 2},
		before: func(s *State) { s.runner("surtr").Tokens = 3 },
		shows:  []string{"tripped jonggrang", "tripped wukong", "ability surtr"}},
	{id: "valkyrie", board: "serpent-path", runners: []at{{"wukong", 32}, {"valkyrie", 31}, {"babayaga", 29}}, dice: []int{2, 3},
		shows: []string{"finished wukong", "ability valkyrie", "finished valkyrie"}},
	{id: "andvari", board: "serpent-path", runners: []at{{"andvari", 27}, {"babayaga", 28}}, dice: []int{2, 3, 3, 1},
		before: func(s *State) { s.runner("andvari").Ring = true },
		shows:  []string{"ability andvari", "ability andvari", "ability andvari", "ability andvari", "finished babayaga"}},
	{id: "sleipnir", runners: []at{{"sleipnir", 10}, {"jonggrang", 12}}, dice: []int{4, 3, 2},
		shows: []string{"ability sleipnir", "rolled sleipnir", "rolled sleipnir"}},
	{id: "jormungandr", runners: []at{{"jonggrang", 11}, {"vidar", 12}, {"jormungandr", 14}}, dice: []int{4, 3, 1, 2, 5},
		// He is down, so that he is still there when Vidar tries again.
		before: func(s *State) { s.runner("jormungandr").Tripped = true },
		shows:  []string{"ability jormungandr", "ability jormungandr", "moved vidar"}},
	{id: "hel", runners: []at{{"jonggrang", 12}, {"horseman", 14}, {"hel", 12}}, dice: []int{2, 3, 1},
		shows: []string{"tripped jonggrang", "ability hel", "skipped jonggrang"}},
	{id: "cyrano", runners: []at{{"cyrano", 11}, {"jonggrang", 13}, {"vidar", 12}}, dice: []int{2, 5, 2, 1, 3}, answers: "yes yes",
		shows: []string{"ability cyrano", "rolled cyrano", "rolled jonggrang", "tripped jonggrang", "moved cyrano", "moved cyrano", "skipped jonggrang"}},
	{id: "remora", runners: []at{{"jonggrang", 11}, {"remora", 11}}, dice: []int{5, 2, 1}, answers: "yes",
		shows: []string{"ability remora", "moved jonggrang", "moved remora", "moved remora"}},
	{id: "munchausen", runners: []at{{"munchausen", 11}, {"jonggrang", 13}}, dice: []int{4, 2, 2, 1}, answers: "4 yes 6 yes",
		shows: []string{"ability munchausen", "rolled munchausen", "moved munchausen", "ability munchausen", "rolled munchausen"}},
	{id: "hatter", runners: []at{{"hatter", 11}, {"jonggrang", 14}, {"vidar", 17}}, dice: []int{1, 2, 3, 2},
		shows: []string{"ability hatter", "swapped hatter"}},
	{id: "bunyan", runners: []at{{"bunyan", 13}, {"jonggrang", 11}, {"vidar", 10}}, dice: []int{3, 2, 1, 2},
		shows: []string{"moved bunyan", "ability bunyan", "tripped jonggrang", "skipped jonggrang"}},
	{id: "ahab", runners: []at{{"ahab", 11}, {"jonggrang", 13}, {"vidar", 12}}, dice: []int{4, 1, 2, 2}, answers: "jonggrang",
		shows: []string{"ability ahab", "moved ahab", "ability ahab"}},
	{id: "goldilocks", runners: []at{{"goldilocks", 11}, {"jonggrang", 13}}, dice: []int{3, 2, 2},
		shows: []string{"rolled goldilocks", "ability goldilocks", "rolled goldilocks", "rolled jonggrang"}},
	{id: "cinderella", runners: []at{{"jonggrang", 14}, {"vidar", 11}, {"cinderella", 16}}, dice: []int{1, 1},
		before: func(s *State) { s.runner("cinderella").Tokens = 3 },
		shows:  []string{"ability cinderella", "ability cinderella", "finished cinderella", "finished jonggrang"}},
	{id: "faust", runners: []at{{"faust", 11}, {"jonggrang", 13}}, dice: []int{3, 2, 2, 1}, answers: "yes yes",
		before: func(s *State) { s.runner("faust").Tokens = 2 },
		shows:  []string{"ability faust", "ability faust"}},
	{id: "springheel", runners: []at{{"springheel", 8}, {"jonggrang", 11}}, dice: []int{3, 1, 2},
		shows: []string{"moved springheel", "moved springheel"}},

	{id: "tailwind", board: "serpent-path", runners: []at{{"wukong", 3}, {"jonggrang", 1}}, dice: []int{2, 3},
		shows: []string{"tile wukong"}},
	{id: "pitfall", board: "crossroads", runners: []at{{"wukong", 3}, {"jonggrang", 1}}, dice: []int{2, 3},
		shows: []string{"tile wukong"}},
	{id: "laurel", board: "serpent-path", runners: []at{{"wukong", 18}, {"jonggrang", 17}}, dice: []int{2, 1},
		shows: []string{"tile wukong"}},
	{id: "trip", board: "serpent-path", runners: []at{{"wukong", 23}, {"jonggrang", 24}}, dice: []int{2, 2, 2, 1},
		shows: []string{"tile wukong", "tripped wukong", "skipped wukong"}, turns: 3},
	{id: "vine", board: "beanstalk", runners: []at{{"wukong", 8}, {"jonggrang", 11}}, dice: []int{2, 2},
		shows: []string{"tile wukong", "moved wukong", "moved wukong"}},
	{id: "ring", board: "fairy-rings", runners: []at{{"wukong", 3}, {"jonggrang", 23}}, dice: []int{2, 2},
		shows: []string{"tile wukong", "tile jonggrang"}},
	{id: "boot", board: "beanstalk", runners: []at{{"wukong", 13}, {"jonggrang", 24}}, dice: []int{2, 1},
		shows: []string{"tile wukong", "tile jonggrang"}},
	{id: "light", board: "night-market", runners: []at{{"wukong", 3}, {"jonggrang", 14}, {"vidar", 13}}, dice: []int{2, 3, 1, 1, 2, 3},
		shows: []string{"lights ", "tile wukong", "tripped wukong", "tile vidar"}},
	{id: "gate", board: "mount-meru", runners: []at{{"wukong", 7}, {"jonggrang", 6}}, dice: []int{1, 4}, answers: "yes",
		shows: []string{"gate wukong", "moved jonggrang"}},
	{id: "summit", board: "mount-meru", runners: []at{{"wukong", 17}, {"jonggrang", 16}}, dice: []int{3, 1, 5, 1},
		before: func(s *State) { s.runner("wukong").High, s.runner("jonggrang").High = true, true },
		shows:  []string{"gate wukong", "moved wukong", "moved wukong"}},
}

func TestDemos(t *testing.T) {
	films := map[string]demoFilm{}
	for _, d := range demos {
		if _, twice := films[d.id]; twice {
			t.Errorf("%s is there twice", d.id)
		}
		films[d.id] = film(t, d)
	}
	for _, r := range Roster {
		if _, ok := films[r.ID]; !ok {
			t.Errorf("%s has no demo", r.ID)
		}
	}
	for _, id := range allBoards() {
		for _, at := range content.BoardByID(id).Spaces {
			if at.Tile != nil {
				if _, ok := films[string(at.Tile.Kind)]; !ok {
					t.Errorf("the %s tile has no demo", at.Tile.Kind)
				}
			}
		}
	}
	if t.Failed() {
		return
	}
	now, err := json.Marshal(films)
	if err != nil {
		t.Fatal(err)
	}
	now = append(now, '\n')
	if os.Getenv("DEMOS") == "write" {
		if err := os.WriteFile(demosFile, now, 0o644); err != nil {
			t.Fatal(err)
		}
		return
	}
	then, err := os.ReadFile(demosFile)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(now, then) {
		t.Error("the demos in the rules are out of date: run DEMOS=write go test -run TestDemos ./internal/engine in server/, and look at the ones that changed")
	}
}

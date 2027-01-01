// What each racer sounds like when it takes a step. A step lasts at most
// STEP_MS (half a second), so a walk never blurs together.
import { bell, later, noise, thud, tone, type Sound } from "./synth";

/** The nth step of a walk, counted from 0: feet take turns, and some racers play a tune. */
type Step = (n: number) => Sound;

const left = (n: number) => n % 2 === 0;
const pick = <T,>(n: number, ...from: T[]) => from[n % from.length];

const STEPS: Record<string, Step> = {
  // Slithers on her snakes, which hiss.
  medusa: (n) => [noise(left(n) ? [2600, 5200] : [5200, 2600], 0.3, 0.5, { q: 2, attack: 0.08 }), noise(7500, 0.12, 0.35, { q: 6, at: 0.22, attack: 0.04 })],
  // His staff knocks on the ground.
  wukong: (n) => [tone("triangle", left(n) ? 980 : 780, 0.09, 0.6), noise(1900, 0.03, 0.5, { q: 3 }), noise(420, 0.09, 0.5, { at: 0.13 })],
  // A cape swishes over a creaking heel, and a bat squeaks.
  dracula: (n) => [noise([500, 1500], 0.26, 0.6, { attack: 0.1 }), tone("triangle", 210, 0.06, 0.6), ...(left(n) ? [] : [tone("sine", [3300, 4300], 0.05, 0.16, { at: 0.2 }), tone("sine", [3500, 4500], 0.05, 0.16, { at: 0.27 })])],
  // Hops: two soft paws and a spring.
  hare: () => [tone("sine", [280, 720], 0.16, 0.45), noise(700, 0.05, 0.5, { at: 0.17 }), noise(850, 0.05, 0.4, { at: 0.23 })],
  // A heavy shell clunks down, slowly.
  tortoise: (n) => [thud(180, 0.2, 0.6), tone("triangle", left(n) ? 472 : 416, 0.12, 0.5, { at: 0.03 }), tone("sawtooth", [120, 165], 0.2, 0.1, { at: 0.2, soft: 700, attack: 0.06 })],
  // One huge foot after the other. A phone can't play the lowest part, so there is a higher one too.
  cyclops: (n) => [thud(left(n) ? 130 : 112, 0.34, 0.6), noise(520, 0.2, 1.5, { q: 0.7 }), tone("triangle", left(n) ? [420, 130] : [370, 120], 0.2, 0.6), noise(2400, 0.14, 0.14, { at: 0.1 })],
  // Sneaks through dry leaves.
  robin: (n) => [noise(4200, 0.07, 0.35), noise(3300, 0.09, 0.4, { at: 0.06 }), noise(5400, 0.06, 0.25, { at: 0.14 }), thud(left(n) ? 190 : 170, 0.07, 0.35, 0.03)],
  // Plays a march on his pipe, a note a step.
  piper: (n) => {
    const f = pick(n, 784, 988, 1175, 988, 880, 1047, 1319, 1047);
    return [tone("sine", f, 0.24, 0.42, { attack: 0.03, wobble: [6, 0.01] }), tone("triangle", f * 2, 0.16, 0.06, { attack: 0.03 }), noise(f * 2, 0.08, 0.12, { q: 2 }), noise(900, 0.04, 0.25)];
  },
  // Clip-clop.
  horseman: () => [tone("sine", [920, 640], 0.06, 0.8), noise(1300, 0.03, 0.5, { q: 4 }), tone("sine", [660, 450], 0.07, 0.8, { at: 0.17 }), noise(900, 0.03, 0.5, { q: 4, at: 0.17 })],
  // A wet slap, and a sucker pops loose.
  kraken: (n) => [noise([900, 260], 0.16, 0.8, { q: 1.5 }), tone("sine", [170, 90], 0.12, 0.5), tone("sine", left(n) ? [260, 900] : [320, 1100], 0.06, 0.55, { at: 0.22 })],
  // Gold in his pockets.
  leprechaun: (n) => [noise(1700, 0.04, 0.4), ...bell(left(n) ? 2350 : 2640, 0.16, 0.22, 0.03), ...bell(left(n) ? 2960 : 3140, 0.14, 0.18, 0.1), ...bell(3520, 0.12, 0.12, 0.16)],
  // Claws scratch, the hut on top creaks, and now and then it clucks.
  babayaga: (n) => [noise(2700, 0.05, 0.5, { q: 2 }), noise(2300, 0.06, 0.4, { q: 2, at: 0.06 }), left(n) ? tone("sawtooth", [230, 330], 0.2, 0.22, { soft: 1400, at: 0.12, attack: 0.05 }) : tone("square", [620, 420], 0.07, 0.2, { soft: 2200, at: 0.16 }), ...(left(n) ? [] : [tone("square", [700, 980], 0.09, 0.2, { soft: 2400, at: 0.25 })])],
  // Never the same shape twice.
  loki: (n) => [tone(pick(n, "square", "sine", "sawtooth"), pick<[number, number]>(n, [330, 494], [740, 392], [220, 587]), 0.2, pick(n, 0.18, 0.5, 0.2), { soft: 2600, wobble: [14, 0.05] }), noise(pick(n, 600, 2500, 1200), 0.05, 0.4)],
  // Every step comes back, twice.
  echo: (n) => {
    const step = (gain: number): Sound => [tone("sine", left(n) ? 1240 : 1100, 0.1, gain), noise(1500, 0.03, gain)];
    return [...step(0.55), ...later(0.15, step(0.25)), ...later(0.3, step(0.11))];
  },
  // Wax wings flapping as hard as they can.
  icarus: () => [0, 0.09, 0.18, 0.27].map((at, i) => noise([700, 1300], 0.09, 0.75 - i * 0.12, { at, attack: 0.03, q: 0.8 })),
  // Flat duck feet, and a quack nobody believes.
  cassandra: (n) => [noise(1100, 0.06, 0.9, { q: 0.8 }), tone("sawtooth", left(n) ? [440, 340] : [390, 300], 0.12, 0.3, { at: 0.1, soft: 1800, wobble: [38, 0.06] })],
  // Tiny wings hum at his heels.
  hermes: (n) => [tone("triangle", left(n) ? 460 : 520, 0.2, 0.25, { wobble: [42, 0.14], attack: 0.03 }), noise(6000, 0.16, 0.2, { attack: 0.05 }), tone("sine", left(n) ? 2093 : 2349, 0.16, 0.22, { at: 0.05 })],
  // Something rattles in the box.
  pandora: (n) => [noise(500, 0.06, 0.6), ...[0.05, 0.1, 0.17, 0.22].map((at, i) => tone("square", pick(n + i, 520, 690, 580, 760), 0.03, 0.22, { at, soft: 3000 })), ...bell(1800, 0.08, 0.14, 0.12)],
  // Bronze armour.
  achilles: (n) => [thud(200, 0.08, 0.6), tone("square", left(n) ? 1130 : 1010, 0.13, 0.12, { at: 0.02 }), tone("square", left(n) ? 1710 : 1530, 0.1, 0.1, { at: 0.02 }), noise(3600, 0.09, 0.25, { q: 3, at: 0.02 })],
  // Quick sneakers that squeak.
  atalanta: (n) => [noise(1000, 0.04, 0.8), noise(1200, 0.04, 0.7, { at: 0.14 }), tone("sine", left(n) ? [1500, 2100] : [2000, 1450], 0.07, 0.28, { at: 0.17 })],
  // Stone paws drag over sand.
  sphinx: (n) => [noise([420, 260], 0.34, 0.7, { q: 1.2, attack: 0.06 }), noise([5200, 3800], 0.3, 0.16, { attack: 0.08 }), thud(left(n) ? 128 : 116, 0.16, 0.7, 0.24)],
  // Pillows, and a lullaby.
  morpheus: (n) => [noise(260, 0.18, 0.6, { attack: 0.05, q: 0.7 }), tone("sine", pick(n, 659, 523, 587, 494), 0.44, 0.3, { at: 0.04, attack: 0.06 }), tone("sine", pick(n, 1318, 1046, 1174, 988), 0.3, 0.08, { at: 0.04, attack: 0.06 })],
  // An oar dips and the boat groans.
  charon: (n) => [noise([350, 1300], 0.24, 0.6, { attack: 0.05 }), noise([1600, 700], 0.16, 0.25, { at: 0.2 }), tone("sawtooth", left(n) ? [95, 78] : [74, 92], 0.3, 0.35, { soft: 520, attack: 0.07, at: 0.08 })],
  // High heels and a wrong note.
  eris: (n) => [noise(3000, 0.025, 0.9, { q: 4 }), tone("square", left(n) ? 466 : 415, 0.11, 0.14, { soft: 2400, at: 0.03 }), tone("square", left(n) ? 659 : 587, 0.11, 0.14, { soft: 2400, at: 0.03 }), noise(2300, 0.02, 0.5, { q: 4, at: 0.11 })],
  // Chariot wheels rumble and the sun sizzles.
  phaethon: () => [0, 0.07, 0.14, 0.21, 0.28].map((at, i) => tone("triangle", i % 2 ? 165 : 190, 0.06, 0.55, { at })).concat(noise([6500, 8500], 0.34, 0.16, { attack: 0.05 })),
  // A mighty bounce in big sneakers, and the bell at her neck clonks.
  mooncow: (n) => [tone("triangle", left(n) ? [130, 400] : [150, 460], 0.22, 0.6), tone("square", left(n) ? 560 : 610, 0.09, 0.14, { soft: 1800, at: 0.05 }), tone("square", left(n) ? 845 : 905, 0.07, 0.09, { soft: 2400, at: 0.05 }), thud(140, 0.1, 0.55, 0.26)],
  // Tiny hooves on tiptoe.
  kancil: (n) => [0, 0.08, 0.16].map((at, i) => tone("sine", [pick(n + i, 1700, 1500, 1850), 1200], 0.035, 0.6 - i * 0.1, { at })),
  // A wave rolls in under a gong.
  kidul: (n) => [noise([400, 1900], 0.26, 0.4, { attack: 0.12, q: 0.6 }), noise([1900, 600], 0.2, 0.25, { at: 0.24, attack: 0.03, q: 0.6 }), ...bell(pick(n, 294, 315, 440, 392), 0.42, 0.32)],
  // Wire muscles, iron bones, and sparks.
  gatotkaca: (n) => [tone("sawtooth", left(n) ? [160, 110] : [185, 125], 0.16, 0.35, { soft: 1600 }), tone("triangle", 1480, 0.18, 0.2, { wobble: [30, 0.03] }), noise(5000, 0.03, 0.5, { at: 0.12 }), noise(6200, 0.03, 0.4, { at: 0.17 }), noise(4500, 0.02, 0.4, { at: 0.2 })],
  // A belly that wobbles after every stomp.
  butoijo: (n) => [thud(125, 0.2, 0.9), tone("sine", left(n) ? [240, 130] : [130, 250], 0.26, 0.5, { at: 0.14, wobble: [17, 0.25] })],
  // Stone shoes on deck, and the boat around him creaks.
  malin: (n) => [thud(left(n) ? 150 : 135, 0.14, 0.7), noise(1100, 0.05, 0.6, { q: 2 }), tone("sawtooth", left(n) ? [210, 290] : [290, 220], 0.2, 0.16, { soft: 1100, at: 0.13, attack: 0.05 })],
  // Two drums and a little cymbal: the band that always walks along with them.
  ondel: (n) => [tone("sine", left(n) ? [250, 170] : [390, 300], 0.13, 0.75), tone("sine", left(n) ? [390, 300] : [250, 170], 0.1, 0.45, { at: 0.18 }), noise(8000, 0.07, 0.35, { q: 1.5 }), noise(8000, 0.1, 0.35, { q: 1.5, at: 0.24 })],
  // Flip-flops: plak, plok.
  kabayan: (n) => [noise(left(n) ? 1700 : 1250, 0.045, 1, { q: 1.2 }), tone("triangle", left(n) ? [880, 560] : [640, 400], 0.06, 0.45), noise(left(n) ? 2300 : 1800, 0.03, 0.5, { at: 0.12 }), noise([800, 500], 0.14, 0.2, { at: 0.18, attack: 0.05 })],
  // The ground shakes, and he is still snoring.
  kumbakarna: (n) => [thud(88, 0.3, 0.9), noise(300, 0.24, 0.8, { q: 0.8 }), left(n) ? tone("sawtooth", [92, 118], 0.27, 0.6, { at: 0.2, attack: 0.1, soft: 900, wobble: [24, 0.1] }) : tone("sine", [760, 500], 0.24, 0.14, { at: 0.2, attack: 0.08 })],
  // No feet at all: she drifts, and sometimes giggles.
  kuntilanak: (n) => [tone("sine", left(n) ? [610, 700] : [700, 580], 0.42, 0.32, { attack: 0.14, wobble: [6, 0.025] }), noise(1500, 0.38, 0.12, { attack: 0.15 }), ...(n % 3 === 2 ? [0.12, 0.2, 0.28].map((at, i) => tone("triangle", [1250 - i * 90, 1050 - i * 90], 0.07, 0.22, { at })) : [])],
  // Temple blocks set down, one of the thousand, with anklets.
  jonggrang: (n) => [noise(620, 0.07, 0.8, { q: 2.5 }), thud(left(n) ? 260 : 232, 0.09, 0.5), ...bell(4100, 0.07, 0.1, 0.06), ...bell(3700, 0.07, 0.1, 0.12), ...bell(4300, 0.09, 0.1, 0.19)],
  // Light feet and a bowstring.
  arjuna: (n) => [noise(1400, 0.04, 0.45), tone("sawtooth", left(n) ? [330, 318] : [392, 380], 0.3, 0.26, { at: 0.05, soft: 1900, wobble: [28, 0.02] })],
  // Bare tiptoes, and coins in the sack.
  tuyul: (n) => [noise(1200, 0.03, 0.4), noise(1000, 0.03, 0.3, { at: 0.12 }), ...bell(left(n) ? 2790 : 3140, 0.12, 0.16, 0.06), ...bell(3520, 0.1, 0.12, 0.14)],
  // Puffing behind a boulder that grinds along.
  sisyphus: (n) => [noise(left(n) ? [240, 380] : [380, 240], 0.36, 0.9, { q: 0.8, attack: 0.06 }), thud(110, 0.14, 0.6, 0.1), noise([1500, 700], 0.14, 0.22, { at: 0.24, attack: 0.05 })],
  // Hooves in running shoes, and a flutter of tiny wings.
  pegasus: (n) => [noise(800, 0.05, 0.7), noise(1000, 0.05, 0.6, { at: 0.11 }), ...[0.18, 0.23, 0.28].map((at) => noise([1800, 2600], 0.04, 0.35, { at })), ...(left(n) ? [] : [tone("sine", [1300, 1700], 0.07, 0.2, { at: 0.2 })])],
  // Lead boots on the sea floor, with bubbles.
  davyjones: (n) => [thud(left(n) ? 105 : 95, 0.26, 0.9), tone("triangle", left(n) ? 330 : 300, 0.08, 0.35), ...[0.14, 0.2, 0.27].map((at, i) => tone("sine", [380 + i * 120, 760 + i * 160], 0.05, 0.3, { at }))],
  // A tired donkey trots, and the armour rattles.
  quixote: (n) => [tone("sine", [780, 540], 0.06, 0.6), tone("sine", [600, 420], 0.06, 0.6, { at: 0.16 }), tone("square", left(n) ? 1250 : 1120, 0.07, 0.08, { at: 0.05 }), noise(3800, 0.05, 0.2, { at: 0.05, q: 3 })],
  // A chisel taps a rune, and the thread hums.
  skuld: (n) => [noise(3100, 0.03, 0.6, { q: 4 }), tone("triangle", left(n) ? 1180 : 1050, 0.06, 0.4), tone("sine", left(n) ? 294 : 330, 0.35, 0.2, { at: 0.06, attack: 0.08 })],
  // Big paws, and the broken end of a chain drags behind.
  fenrir: (n) => [thud(left(n) ? 130 : 115, 0.16, 0.8), noise(500, 0.1, 0.5, { at: 0.02 }), ...[0.14, 0.2, 0.27].flatMap((at, i) => bell(2100 + i * 260, 0.06, 0.18, at))],
  // One enormous boot, one ordinary one.
  vidar: (n) => (left(n) ? [thud(82, 0.3, 1), noise(220, 0.16, 0.7, { q: 0.8 })] : [noise(900, 0.06, 0.6), tone("triangle", 260, 0.06, 0.4)]),
  // Wet feet on deck, and a gull now and then.
  njord: (n) => [noise(left(n) ? [500, 1300] : [1300, 500], 0.32, 0.6, { attack: 0.1 }), tone("triangle", 180, 0.07, 0.5), ...(n % 3 === 2 ? [tone("sine", [1500, 1050], 0.16, 0.2, { at: 0.15 })] : [])],
  // Tiny claws on bark, and a chitter.
  ratatoskr: (n) => [0, 0.05, 0.1, 0.15].map((at) => noise(2700, 0.02, 0.6, { at, q: 3 })).concat([0.2, 0.25].map((at) => tone("square", left(n) ? [1900, 1500] : [2100, 1700], 0.035, 0.12, { at }))),
  // Boots, and an axe against a shield.
  einherji: (n) => [thud(150, 0.12, 0.7), noise(700, 0.06, 0.6), ...(left(n) ? [] : bell(1350, 0.18, 0.22, 0.1))],
  // The ground hisses where he treads.
  surtr: (n) => [thud(left(n) ? 85 : 78, 0.28, 0.9), noise([1200, 5200], 0.32, 0.5, { at: 0.06, attack: 0.05 }), ...[0.1, 0.19, 0.26].map((at) => noise(3000, 0.02, 0.6, { at, q: 5 }))],
  // A wing beat over ringing mail.
  valkyrie: (n) => [noise(left(n) ? [400, 1500] : [1500, 400], 0.28, 0.7, { attack: 0.1 }), ...bell(left(n) ? 1568 : 1760, 0.2, 0.18, 0.05)],
  // Short quick steps under a bag of gold.
  andvari: (n) => [noise(900, 0.04, 0.6), noise(800, 0.04, 0.5, { at: 0.12 }), ...bell(left(n) ? 2350 : 2640, 0.14, 0.18, 0.05), ...bell(3140, 0.12, 0.14, 0.16)],
  // Eight hooves, all in one step.
  sleipnir: (n) => Array.from({ length: 8 }, (_, i) => noise(left(n) === (i % 2 === 0) ? 780 : 1000, 0.035, 0.6, { at: i * 0.035 })),
  // The sea parts for something far too long.
  jormungandr: (n) => [noise(left(n) ? [260, 800] : [800, 260], 0.42, 0.9, { q: 0.8, attack: 0.12 }), tone("sine", left(n) ? [95, 125] : [125, 95], 0.36, 0.5, { attack: 0.08 })],
  // Slippers on ice, and a cold bell.
  hel: (n) => [noise([2400, 1500], 0.2, 0.35, { attack: 0.05 }), ...bell(left(n) ? 587 : 554, 0.35, 0.3, 0.05)],
  // Riding boots, and the tip of a rapier swishes by.
  cyrano: (n) => [noise(1000, 0.05, 0.7), tone("triangle", 300, 0.06, 0.45), noise(left(n) ? [2500, 6000] : [6000, 2500], 0.14, 0.4, { at: 0.12, attack: 0.05, q: 2 }), ...(left(n) ? [] : bell(3300, 0.12, 0.14, 0.22))],
  // Flippers, and a sucker that lets go of the floor.
  remora: (n) => [noise([500, 1300], 0.1, 0.7, { q: 1.5 }), noise([500, 2200], 0.14, 0.4, { at: 0.12, attack: 0.08, q: 2.5 }), tone("sine", left(n) ? [300, 1000] : [360, 1200], 0.06, 0.5, { at: 0.26 })],
  // Spurs, and now and then a far cannon.
  munchausen: (n) => [noise(850, 0.06, 0.7), ...[0.04, 0.1, 0.16].flatMap((at, i) => bell(2700 + i * 210, 0.08, 0.16, at)), ...(n % 3 === 2 ? [thud(90, 0.3, 0.8, 0.16), noise(300, 0.2, 0.4, { at: 0.16 })] : [])],
  // A skip, and the teacup rattles on its saucer.
  hatter: (n) => [noise(1100, 0.04, 0.5), noise(1300, 0.03, 0.4, { at: 0.1 }), ...[0.05, 0.1, 0.14, 0.2].flatMap((at, i) => bell((left(n) ? 1900 : 2130) + (i % 2) * 380, 0.07, 0.18, at))],
  // A lumberjack's boot: the forest shakes, and twigs snap.
  bunyan: (n) => [thud(left(n) ? 92 : 82, 0.34, 1), noise(380, 0.2, 0.9, { q: 0.7 }), ...[0.12, 0.19].map((at) => noise(2300, 0.025, 0.7, { at, q: 3 }))],
  // One boot, one whalebone leg on the deck.
  ahab: (n) => (left(n) ? [noise(700, 0.08, 0.8), thud(150, 0.12, 0.6)] : [tone("triangle", 620, 0.09, 0.9), tone("sine", 1240, 0.05, 0.4), noise(1800, 0.02, 0.6, { q: 3 })]),
  // Little shoes on a wooden floor that creaks.
  goldilocks: (n) => [noise(1500, 0.035, 0.7), tone("triangle", left(n) ? 520 : 460, 0.06, 0.5), ...(left(n) ? [] : [tone("sawtooth", [230, 310], 0.18, 0.14, { at: 0.12, soft: 1400, attack: 0.05, wobble: [23, 0.06] })])],
  // Glass on marble.
  cinderella: (n) => [...bell(left(n) ? 2489 : 2960, 0.2, 0.3), noise(4200, 0.02, 0.5, { q: 3 }), noise([900, 2200], 0.2, 0.16, { at: 0.08, attack: 0.08 })],
  // Slippers over old floorboards, and a page turns.
  faust: (n) => [noise(600, 0.09, 0.6), tone("triangle", left(n) ? 210 : 190, 0.07, 0.4), noise(left(n) ? [2200, 4600] : [4600, 2200], 0.18, 0.3, { at: 0.14, attack: 0.07 })],
  // Boing, on springs.
  springheel: (n) => [tone("triangle", left(n) ? [170, 560] : [200, 680], 0.32, 0.6, { wobble: [19, 0.2] }), noise(2600, 0.03, 0.5, { q: 3 })],
  // A very long body goes by, scale after scale.
  naga: (n) => [noise(left(n) ? [500, 1100] : [1100, 500], 0.4, 0.45, { q: 1.5, attack: 0.1 }), ...[0, 0.06, 0.12, 0.18, 0.24, 0.3].map((at, i) => noise(2900 + (i % 2) * 700, 0.025, 0.4, { q: 5, at }))],
};

/** Makes every racer about as loud as the next to the ear. Measured, not guessed: measure again after changing a step. */
const LEVELS: Record<string, number> = {
  cyclops: 0.7, dracula: 1.15, hare: 1.5, robin: 1.6, piper: 0.48, horseman: 0.48, kraken: 1.3, leprechaun: 0.74, babayaga: 1.35, loki: 0.74,
  echo: 0.62, cassandra: 1.4, hermes: 0.67, achilles: 1.3, atalanta: 1.1, sphinx: 1.4, morpheus: 0.47, charon: 1.45, eris: 1.5,
  phaethon: 1.3, mooncow: 1.15, kancil: 0.5, kidul: 0.8, gatotkaca: 1.1, malin: 0.8, ondel: 0.9, kabayan: 1.4, kuntilanak: 0.37,
  jonggrang: 1.5, arjuna: 1.45, naga: 1.75,
  skuld: 0.82, fenrir: 0.42, vidar: 0.36, njord: 0.91, ratatoskr: 1.8, einherji: 0.57, surtr: 0.29, valkyrie: 0.91, andvari: 1.07, sleipnir: 1.8, jormungandr: 0.32, hel: 0.73,
  cyrano: 1.14, remora: 1.05, munchausen: 0.87, hatter: 1.12, bunyan: 0.69, ahab: 0.67, goldilocks: 1.15, cinderella: 0.9, faust: 1.35, springheel: 0.72,
};

/** The sound of a racer's nth step. */
export function stepOf(racerId: string, n: number): Sound {
  const step = STEPS[racerId]?.(n) ?? [noise(900, 0.06, 0.6), thud(170, 0.08, 0.5)];
  const level = LEVELS[racerId] ?? 1;
  return step.map((l) => ({ ...l, gain: l.gain * level }));
}

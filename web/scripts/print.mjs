/**
 * Makes the print edition for playtests on paper, as A4 PDFs in print/ (not in git):
 * cards, boards (two pages each, to tape together), tokens and rules.
 * Everything comes from content/ and the game's own drawings.
 * Needs Python 3, Chrome, and a built site (pnpm build) for its styles.
 *
 *   node scripts/print.mjs
 */
import { execFileSync } from "node:child_process";
import { globSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createViteServer } from "vitest/node";

const web = join(import.meta.dirname, "..");
const root = join(web, "..");
const cardArt = join(root, "art/cards");
const out = join(root, "print");
mkdirSync(out, { recursive: true });

// The game's own components and content.
const vite = await createViteServer({ root: web, configFile: false, appType: "custom", logLevel: "error", server: { middlewareMode: true, watch: null, ws: false }, resolve: { alias: { "@": join(web, "src") } } });
const load = (path) => vite.ssrLoadModule(`/src/${path}`);
const { BOARDS, RACERS } = await load("lib/content.ts");
const { CELL, layoutBoard } = await load("lib/board.ts");
const { BoardArt, MARGIN, TileIcon } = await load("components/game/BoardArt.tsx");
const { Glyph } = await load("components/game/Glyph.tsx");
const { RacerFace } = await load("components/game/RacerFace.tsx");
const { Rules } = await load("components/Rules.tsx");

// Every drawing gets ids of its own: on one page, equal ids would make it use another drawing's clip paths.
let drawings = 0;
const draw = (component, props) => renderToStaticMarkup(h(component, props), { identifierPrefix: `p${drawings++}-` });

const data = (path, type) => `data:${type};base64,${readFileSync(path).toString("base64")}`;
const FONTS = `
@font-face { font-family: Title; src: url(${data(join(cardArt, "fonts/TitanOne.ttf"), "font/ttf")}) }
@font-face { font-family: Body; font-weight: 100 900; src: url(${data(join(cardArt, "fonts/Grandstander.ttf"), "font/ttf")}) }
:root { --font-title: Title; --font-body: Body }`;
const BASE = `${FONTS}
@page { size: A4; margin: 0 }
* { box-sizing: border-box; -webkit-print-color-adjust: exact }
html, body { margin: 0; background: #fff !important; color: #141414; font-family: Body }
.page { position: relative; width: 210mm; height: 296.9mm; padding: 10mm; overflow: hidden; break-after: page }
.page:last-child { break-after: auto }
h1 { margin: 0; font: 400 7mm/1 Title }
.note { font: 600 3.2mm/1.3 Body; color: #444 }`;

const browser = await chromium.launch({ channel: "chrome" });
/** Pictures are addressed as on the site. */
const local = (html) => html.replaceAll('src="/racers/', `src="${pathToFileURL(join(web, "public/racers")).href}/`);
async function pdf(name, css, body, options = {}) {
  const page = await browser.newPage();
  // A page of its own origin may not read local files, so it starts as one.
  await page.goto(pathToFileURL(join(cardArt, "README.md")).href);
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>${local(body)}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const broken = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
  if (broken.length) throw new Error(`${name}: missing pictures ${broken.slice(0, 3)}`);
  await page.pdf({ path: join(out, name), format: "A4", printBackground: true, preferCSSPageSize: true, ...options });
  await page.close();
  console.log(`print/${name}`);
}
const pages = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

// ---- Cards: 63 x 88 mm, nine on a page ----

const AID = `<div class="aid"><h2>Your turn</h2><ol>
<li>Abilities “at the start of my turn”.</li>
<li>Roll the die and move. Leave the die on the table until the next racer rolls.</li>
<li><b>The tile</b> you end up on goes off.</li>
<li><b>Then abilities</b>, in turn order: passing, ending a move, “after I move”.</li>
</ol><p>A tripped racer misses its next turn: take off its marker then.</p>
<table><tr><th>Race</th><th>1st</th><th>2nd</th></tr><tr><td>1</td><td>3</td><td>1</td></tr><tr><td>2, 3</td><td>4</td><td>2</td></tr><tr><td>4</td><td>5</td><td>3</td></tr></table></div>`;

async function cards() {
  execFileSync("python3", ["build.py"], { cwd: cardArt, stdio: "ignore" });
  const styles = new Set();
  const all = [];
  for (const file of ["cards", "cards-nusantara", "cards-tales", "cards-norse"]) {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(join(cardArt, `out/${file}.html`)).href);
    const set = await page.evaluate(() => ({ css: document.querySelector("style").textContent, cards: [...document.querySelectorAll("article")].map((a) => ({ name: a.getAttribute("aria-label"), text: a.querySelector(".fx p").textContent, html: a.outerHTML })) }));
    styles.add(set.css);
    all.push(...set.cards);
    await page.close();
  }
  // What a card says on paper must be what it says in the game.
  for (const r of RACERS) if (all.find((c) => c.name === r.name)?.text !== r.text) throw new Error(`${r.name}'s card differs from content/racers.json: update art/cards/racers.py`);
  if (all.length !== RACERS.length) throw new Error(`${all.length} cards for ${RACERS.length} racers`);
  const slots = [...all.map((c) => `<div class="fit">${c.html}</div>`), ...Array(5).fill(AID)];
  const css = `${[...styles].join("\n")}${BASE}
.sheet { display: grid; grid-template-columns: repeat(3, 63mm); grid-auto-rows: 88mm; gap: 2mm; justify-content: center }
.slot { position: relative; overflow: hidden; border-radius: 7mm }
.fit { zoom: calc(63 / 25.4 * 96 / 280) }
.aid { height: 100%; padding: 4mm 4.5mm; border: .6mm solid #141414; border-radius: 7mm; font: 600 2.9mm/1.25 Body; background: #fffdf2 }
.aid h2 { margin: 0 0 1.5mm; font: 400 5mm/1 Title; text-align: center } .aid ol { margin: 0; padding-left: 4mm } .aid li { margin-bottom: 1mm } .aid p { margin: 1mm 0 }
.aid table { width: 100%; border-collapse: collapse; text-align: center } .aid td, .aid th { border-top: .25mm solid #141414; padding: .4mm }`;
  await pdf("cards.pdf", css, pages(slots, 9).map((p) => `<div class="page"><div class="sheet">${p.map((s) => `<div class="slot">${s}</div>`).join("")}</div></div>`).join(""));
}

// ---- Boards: a space is 22 mm on all of them ----

const SPACE = 22;
/** What the right half lies on, when it is glued to the left one. */
const FLAP = 8;

async function boards() {
  const mm = SPACE / CELL;
  const body = BOARDS.map((board) => {
    // Upright, unless that is too high for a page.
    const plain = layoutBoard(board, false);
    const layout = plain.rows > 12 ? layoutBoard(board, true) : plain;
    const [w, height] = [(layout.cols * CELL + 2 * MARGIN) * mm, (layout.rows * CELL + 2 * MARGIN) * mm];
    const half = w / 2;
    const art = draw(BoardArt, { board, layout, className: "art" });
    const part = (side, from, width) => `<div class="page"><div class="crop" style="width:${width}mm;height:${height}mm;${side === "left" ? "right:10mm" : "left:10mm"}"><div style="position:absolute;left:${-from}mm;width:${w}mm;height:${height}mm">${art}</div>${side === "left" ? `<i class="seam" style="left:${half}mm"></i>` : ""}</div>${side === "right" ? '<i class="seam" style="left:10mm"></i>' : ""}<p class="note foot" style="top:${14 + height}mm"><b>${board.name}, ${side} half.</b> ${side === "left" ? `Glue the other half on top, up to the dashed line.` : "Cut along the dashed line on the left."}</p></div>`;
    return part("left", 0, half + FLAP) + part("right", half, half);
  }).join("");
  await pdf("boards.pdf", `${BASE}
.crop { position: absolute; top: 9mm; overflow: hidden } .art { display: block; width: 100%; height: 100% }
.seam { position: absolute; top: 0; bottom: 0; border-left: .3mm dashed #888 }
.foot { position: absolute; left: 10mm; right: 10mm; margin: 0 }`, body);
}

// ---- Tokens: 18 mm across, so that they fit on a space ----

const glyph = (name, tone) => draw(Glyph, { name, tone });
const MARKERS = [
  { n: 6, name: "Tripped", art: glyph("swirl", "#ffe14d"), ground: "#d9a066", use: "On a racer that has tripped, until it has missed its turn." },
  { n: 1, name: "Asleep", art: glyph("zzz", "#a9b8ff"), ground: "#fff", use: "The Hare, until he has missed his turn." },
  { n: 1, name: "Cursed", art: glyph("orb", "#b98bff"), ground: "#4a1d96", use: "On the racer that Cassandra names, until her next turn." },
  { n: 1, name: "The ring", art: glyph("ring", "#ffc21a"), ground: "#fff3c4", use: "On the card of whoever bears Andvari’s ring." },
  { n: 1, name: "Whale", art: glyph("whale", "#fff"), ground: "#2f7fd1", use: "On the card of the racer that Captain Ahab names." },
  { n: 3, name: "Footprint", art: glyph("bootprint", "#8a5a34"), ground: "#e6d3b3", use: "On the last 3 spaces that Paul Bunyan stood on. Move the oldest one." },
  { n: 1, name: "Rising", text: "▲", ground: "#ffd23f", use: "On Phaethon’s card. Swap it for Falling, and back, at every corner." },
  { n: 1, name: "Falling", text: "▼", ground: "#ff9a4d", use: "See Rising." },
  { n: 2, name: "Used", text: "USED", ground: "#d9ccf2", use: "On Echo’s or Skuld’s card once she has used her ability this round." },
  { n: 1, name: "Reload", text: "WAIT", ground: "#d9ccf2", use: "On Arjuna’s card in the turn after he has shot." },
  { n: 2, name: "River", text: "RIVER", ground: "#a9dcff", use: "Mountain Pass: on the card of a racer that fell back out of the Mountain road. It takes the River road from then on." },
  { n: 1, name: "Red light", art: draw(TileIcon, { tile: { kind: "light", n: 1, green: false }, className: "tile" }), ground: "#ff8f8f", use: "Hidden City: one on each light, to show which is red and which is green. Swap them every round." },
  { n: 1, name: "Green light", art: draw(TileIcon, { tile: { kind: "light", n: 1, green: true }, className: "tile" }), ground: "#8df0ae", use: "See Red light." },
  { n: 1, name: "First", text: "1ST", ground: "#8df0ae", use: "With whoever went first in the race. The lights change just before that racer’s turn." },
  { n: 16, name: "+1", text: "+1", ground: "#9be3c2", use: "On a racer’s card. The bonus of Si Kabayan, Sisyphus and Einherji: two for each +2. Also counts Surtr’s 5 trips and Cinderella’s 5 strikes." },
  { n: 24, name: "Point", art: glyph("coin", "#ffc21a"), ground: "#fff", use: "Points from races, laurels and abilities, and Faust’s coins." },
];

async function tokens() {
  const circle = (inside, ground = "#fff") => `<span class="token" style="background:${ground}">${inside}</span>`;
  const faces = RACERS.map((racer) => `<div class="labelled">${circle(draw(RacerFace, { racer }))}<small>${racer.name}</small></div>`).join("");
  const marks = MARKERS.flatMap((m) => Array(m.n).fill(circle(m.art ? `<span class="art">${m.art}</span>` : `<b>${m.text}</b>`, m.ground))).join("");
  const key = MARKERS.map((m) => `<li><b>${m.name}</b> (${m.n}). ${m.use}</li>`).join("");
  await pdf("tokens.pdf", `${BASE}
.grid { display: flex; flex-wrap: wrap; gap: 2.2mm 2.4mm; margin: 4mm 0 } .labelled { width: 18.5mm; text-align: center } small { display: block; margin-top: .6mm; height: 5mm; font: 600 2.1mm/1.1 Body }
.token { display: inline-flex; align-items: center; justify-content: center; width: 18mm; height: 18mm; border: .7mm solid #141414; border-radius: 50%; overflow: hidden; font: 400 4.4mm/1 Title }
.token img { width: 100%; height: 100%; object-fit: cover } .art { display: block; width: 11mm; height: 11mm } .art svg { width: 100%; height: 100% }
ul { margin: 0; padding-left: 4mm; columns: 2; column-gap: 7mm; font: 600 3.1mm/1.3 Body } li { break-inside: avoid; margin-bottom: 1mm }`,
    `<div class="page"><h1>Racers</h1><p class="note">Cut out the circles. Glue them on card, or on a coin.</p><div class="grid">${faces}</div></div>
<div class="page"><h1>Markers</h1><div class="grid">${marks}</div><ul>${key}</ul></div>`);
}

// ---- Rules: the same words as in the game, with every racer's fine print ----

const SETUP = `<section class="setup"><h1>Myth Marathon on paper</h1><ol>
<li>2 to 5 players. You need two dice, and one more to lay on Ratatoskr’s card. Put a board on the table.</li>
<li>Shuffle the racer cards. Deal 2 per player face up and draft 2 of them each, one at a time, in turn order and then back. Do that twice, and start the second deal one seat further on.</li>
<li>For every race, pick one of your racers in secret and put its card face down. Turn them all over at once, and put their tokens on the start.</li>
<li>After a race, turn its racers away: each races only once. Take point tokens for places, laurels and abilities.</li>
<li>An ability that works once a race: turn the card face down when it has been used.</li>
<li>Baron Munchausen rolls under his hand. Show the die only when somebody doubts him.</li>
<li>A racer that is out of the race goes off the board.</li></ol></section>`;

async function rules() {
  const sheet = globSync(join(web, "out/_next/static/chunks/*.css")).map((f) => readFileSync(f, "utf8")).join("\n");
  if (!sheet) throw new Error("build the site first: pnpm build");
  const html = draw(Rules, {}).replaceAll("<details", "<details open");
  await pdf("rules.pdf", `${sheet}${FONTS}
@page { size: A4; margin: 11mm 11mm 13mm }
html, body { background: #fff !important; min-height: 0 !important; margin: 0; font-family: Body !important; -webkit-print-color-adjust: exact }
body::before, body::after { display: none !important }
.all { columns: 2; column-gap: 8mm; font-size: 8.6pt; line-height: 1.28 }
.all > div { display: block !important; font-size: inherit } .all section { display: block; margin-bottom: 4mm } .all section > * + * { margin-top: 1.2mm }
.all li, .all tr { break-inside: avoid } .all h2 { break-after: avoid; font-family: Title; font-size: 13pt }
.all summary { min-height: 0; padding: 1mm 0 } .all summary svg.rules-arrow { display: none } .all details > div { padding-bottom: 1.5mm }
.all img { max-width: none } .all details p { margin: 0 } .all .text-\\[13px\\] { font-size: 7.8pt }
.setup h1 { font: 400 20pt/1 Title; margin-bottom: 2mm } .setup ol { list-style: decimal; padding-left: 4.5mm } .setup li { margin-bottom: 1mm; font-weight: 600 }`,
    `<div class="all">${SETUP}${html}</div>`, { displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: '<div style="width:100%;text-align:center;font:8px sans-serif;color:#666"><span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
}

try {
  await Promise.all([cards(), boards(), tokens(), rules()]);
} finally {
  await browser.close();
  await vite.close();
}

/**
 * Makes src/app/opengraph-image.jpg, the picture that chat apps and social
 * media show next to a link to the game: the logo and three racer cards.
 * Needs the built site on a local server, and the cards (art/cards/build.py).
 *
 *   node scripts/share-image.mjs http://localhost:8123
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3000";
const root = join(import.meta.dirname, "../..");
const CARDS = ["Medusa", "Count Dracula", "The Hare"];

const browser = await chromium.launch({ channel: "chrome" });
const sheet = await browser.newPage({ viewport: { width: 1880, height: 1400 }, deviceScaleFactor: 2 });
await sheet.goto(pathToFileURL(join(root, "art/cards/out/cards.html")).href);
await sheet.evaluate(() => document.fonts.ready);
await sheet.addStyleTag({ content: "body, body > div { background: transparent !important }" });
const cards = [];
for (const name of CARDS) {
  const png = await sheet.locator(`article[aria-label="${name}"]`).screenshot({ omitBackground: true });
  cards.push(`data:image/png;base64,${png.toString("base64")}`);
}

const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(site);
const logo = page.getByRole("img", { name: "Myth Marathon" }).first();
await logo.waitFor();
await page.evaluate(
  ({ logo, cards }) => {
    document.documentElement.dataset.scene = "meadow";
    const turns = [-7, 0, 7];
    document.body.innerHTML = `<div style="position:fixed;inset:0;overflow:hidden">
      <div style="position:absolute;left:28px;top:140px;width:510px">${logo}</div>
      <p class="font-title" style="position:absolute;left:28px;top:402px;width:510px;text-align:center"><span style="display:inline-block;white-space:nowrap;padding:10px 18px;background:#fff;border:4px solid #141414;border-radius:20px;font-size:21px">Draft legends. Roll dice. Cheat a little.</span></p>
      ${cards.map((src, i) => `<img src="${src}" style="position:absolute;width:242px;max-width:none;left:${[548, 738, 928][i]}px;top:${[150, 128, 150][i]}px;rotate:${turns[i]}deg;z-index:${i === 1 ? 2 : 1}">`).join("")}
    </div>`;
    document.querySelector("svg").style.cssText = "width:100%;max-width:none;height:auto;display:block";
  },
  { logo: await logo.evaluate((el) => el.outerHTML), cards },
);
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
await page.screenshot({ path: join(root, "web/src/app/opengraph-image.jpg"), type: "jpeg", quality: 88 });
await browser.close();

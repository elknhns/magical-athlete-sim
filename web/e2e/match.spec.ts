import { expect, test, type Browser, type Page } from "@playwright/test";

/** A person on their own phone. */
async function visitor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on("pageerror", (err) => {
    throw err;
  });
  return page;
}

/** Drafts whenever it's this player's pick, until the draft is over. */
async function draft(page: Page) {
  const over = page.getByText("Pick in secret");
  const yours = page.getByText(/^(Your pick!|The last card goes to you)/);
  const ids = (attribute: string) => page.locator(`[${attribute}]`).evaluateAll((all, name) => all.map((el) => el.getAttribute(name)), attribute);
  for (;;) {
    await expect(over.or(yours)).toBeVisible({ timeout: 30_000 });
    if (await over.isVisible()) return;
    const taken = await ids("data-slot");
    const free = (await ids("data-card")).find((id) => !taken.includes(id));
    if (!free) continue;
    // The last card may go by itself, so these may come too late.
    await page.locator(`[data-card="${free}"]`).getByRole("button").click({ timeout: 2000 }).catch(() => {});
    await page.getByRole("button", { name: /^Draft / }).click({ timeout: 2000 }).catch(() => {});
    await expect(over.or(page.locator(`[data-slot="${free}"]`))).toBeVisible();
  }
}

/** Everyone rolls and answers whatever they are asked, until each has done so this many times. */
async function race(pages: Page[], times: number) {
  const done = pages.map(() => 0);
  while (done.some((n) => n < times)) {
    for (const [i, page] of pages.entries()) {
      // The last button rolls or says yes. It's disabled while a throw is on its way.
      const button = page.getByRole("region", { name: "This turn" }).getByRole("button", { disabled: false }).last();
      if (!(await button.isVisible())) continue;
      await button.click({ timeout: 2000 }).then(() => done[i]++, () => {});
    }
    await pages[0].waitForTimeout(250);
  }
}

test("two friends draft and race while a third watches", async ({ browser }) => {
  const [ann, ben, cat] = await Promise.all([visitor(browser), visitor(browser), visitor(browser)]);

  // What the server tells a spectator, not just what the page shows.
  const seen: string[] = [];
  cat.on("websocket", (ws) => ws.on("framereceived", (f) => seen.push(String(f.payload))));

  await ann.goto("/");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Host a new race" }).click();
  await expect(ann).toHaveURL(/code=[A-Z]{4}/);
  const code = new URL(ann.url()).searchParams.get("code")!;

  await ben.goto(`/room?code=${code}`);
  await ben.getByLabel("Your name").fill("Ben");
  await ben.getByRole("button", { name: "Join race" }).click();
  await expect(ann.getByText("Players · 2 of 5")).toBeVisible();

  await cat.goto(`/room?code=${code}`);
  await cat.getByRole("button", { name: "Just watch" }).click();
  await expect(cat.getByRole("link", { name: "Stop watching" })).toBeVisible();
  await expect(ann.getByText("1 watching")).toBeVisible();

  // The host waits until Ben is ready.
  await expect(ann.getByRole("button", { name: "Waiting for Ben to be ready" })).toBeDisabled();
  await ben.getByRole("button", { name: "I’m ready" }).click();
  await ann.getByRole("button", { name: "Start the draft" }).click();
  await expect(cat.getByRole("heading", { name: "Snake draft" })).toBeVisible();
  await Promise.all([draft(ann), draft(ben)]);

  // Locked in, and secret for everyone else.
  await ann.getByRole("region", { name: "Your racers left" }).getByRole("button").first().click();
  await ann.getByRole("button", { name: /^Lock in / }).click();
  await expect(ann.getByText("Locked in")).toBeVisible();
  await expect(cat.getByText("Ready", { exact: true })).toHaveCount(1);
  await expect(cat.getByRole("button", { name: /Lock in|Choose a racer/ })).toHaveCount(0);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((m) => m.includes("yourPick"))).toEqual([]);

  // A refresh keeps your seat and your pick.
  await ann.reload();
  await expect(ann.getByText("Locked in")).toBeVisible();

  await ben.getByRole("region", { name: "Your racers left" }).getByRole("button").first().click();
  await ben.getByRole("button", { name: /^Lock in / }).click();

  await expect(cat.getByText("watching")).toBeVisible();
  await race([ann, ben], 2);
  await expect(cat.getByRole("region", { name: "This turn" }).getByRole("button")).toHaveCount(0);

  // Coming back in the middle of a race.
  await Promise.all([ann.reload(), cat.reload()]);
  await expect(ann.getByText("Race 1 of 4")).toBeVisible();
  await expect(cat.getByText("watching")).toBeVisible();
});

test("the rules open on their own page and during a game", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "How to play" }).click();
  await expect(page.getByRole("heading", { name: "Your turn, in order" })).toBeVisible();
  await page.getByText("Kraken", { exact: false }).first().click();
  await expect(page.getByText("It drags a racer once per move", { exact: false })).toBeVisible();

  await page.goto("/");
  await page.getByLabel("Your name").fill("Ann");
  await page.getByRole("button", { name: "Host a new race" }).click();
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(page.getByRole("dialog", { name: "How to play" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("news shows on any page until it is closed", async ({ page }) => {
  await page.goto("/rules");
  await page.getByRole("button", { name: "What’s new" }).first().click();
  const dialog = page.getByRole("dialog", { name: "What’s new" });
  await expect(dialog.getByText("Now", { exact: true }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  const bar = page.getByRole("complementary", { name: "What’s new" });
  await expect(bar).toHaveCount(0);

  // Give it the time to come back, also on the home page.
  await page.reload({ waitUntil: "networkidle" });
  await expect(bar).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByLabel("Your name")).toBeVisible();
  await expect(bar).toHaveCount(0);
});

test("auto roll plays a dealt match until there is something to choose", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Your name").fill("Ann");
  await page.getByRole("button", { name: "Host a new race" }).click();
  await page.getByRole("button", { name: "+ Add a bot" }).click();
  await page.getByRole("button", { name: "Dealt at random" }).click();
  await page.getByRole("button", { name: "Deal the racers" }).click();
  await page.getByRole("region", { name: "Your racers left" }).getByRole("button").first().click();
  await page.getByRole("button", { name: /^Lock in / }).click();
  const sheet = page.getByRole("region", { name: "This turn" });
  await sheet.getByRole("switch", { name: "Auto roll" }).click();
  // Either it rolls for you, or it asks you something that only you can answer.
  await expect(sheet.getByRole("button", { name: "Rolling for you…" }).or(sheet.getByRole("button", { disabled: false }).first())).toBeVisible({ timeout: 30_000 });
});

test("bots race the teams of a simulation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Simulate" }).click();
  await page.getByRole("button", { name: "Icarus", exact: true }).click();
  await expect(page.getByRole("button", { name: "Take Icarus out" })).toBeVisible();
  await page.getByRole("button", { name: "+ Add a team" }).click();
  await page.getByRole("button", { name: "Fill at random" }).click();
  await page.getByRole("button", { name: /^Crossroads/ }).click();
  await page.getByRole("button", { name: "Start the simulation" }).click();
  await expect(page).toHaveURL(/code=[A-Z]{4}&watch=1/);
  await expect(page.getByText("simulation")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Crossroads" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^🤖 Team \d/ })).toBeVisible({ timeout: 30_000 });
});

test("one click starts a race against bots, also without a name", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play against bots" }).click();
  await expect(page.getByRole("heading", { name: "Snake draft" })).toBeVisible();
  await draft(page);
  await page.getByRole("region", { name: "Your racers left" }).getByRole("button").first().click();
  await page.getByRole("button", { name: /^Lock in / }).click();
  await race([page], 1);
  await expect(page.getByText("Race 1 of 4")).toBeVisible();
});

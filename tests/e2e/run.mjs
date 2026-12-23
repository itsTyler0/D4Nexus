/** Browser checks against a running site: BASE_URL=http://localhost:3000 CHROME=/path/to/chrome npm run test:e2e */
import { chromium } from "playwright-core";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const results = [];
const problems = [];
let active = 0;
const waiting = [];
async function check(name, fn, opts = {}) {
  // Four at a time, so timings reflect the site and not the test machine.
  if (active >= 4) await new Promise((r) => waiting.push(r));
  active++;
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, ...opts });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.setDefaultNavigationTimeout(25000);
  p.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
  p.on("response", (r) => r.status() === 500 && !r.url().includes("/_next/image") && problems.push(`${name}: 500 ${r.url()}`));
  // News pictures come from Blizzard. A machine that cannot reach them is not a site fault.
  p.on("console", (m) => m.type() === "error" && !(m.location().url ?? "").includes("/_next/image") && !/status of (401|404|503)/.test(m.text()) && problems.push(`${name}: ${m.text()}`));
  try { await fn(p, (path, until = "networkidle") => p.goto(base + path, { waitUntil: until })); results.push([true, name]); } catch (e) { results.push([false, `${name}: ${e.message.split("\n")[0]}`]); }
  await ctx.close();
  active--;
  waiting.shift()?.();
}
// Prefetches cut off by a reload never settle, so "networkidle" can hang here.
const again = async (p) => { await p.reload({ waitUntil: "load" }); await p.waitForTimeout(900); };
const ok = (v, m) => { if (!v) throw new Error(m); };
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

await Promise.all([
  check("loot table filters, sorts and clears", async (p, go) => {
    await go("/loot");
    await p.getByLabel("Class", { exact: true }).selectOption("rogue");
    await p.getByLabel("Boss", { exact: true }).selectOption("butcher");
    await p.waitForFunction(() => /^\d+ of/.test(document.querySelector("[aria-live=polite].num")?.textContent ?? "") && parseInt(document.querySelector("[aria-live=polite].num").textContent) < 60);
    const n = await p.locator("tbody tr").count();
    ok(n > 0, "no rows");
    for (const t of await p.locator("tbody tr td:nth-child(5)").allTextContents()) ok(t.includes("Butcher"), `wrong source ${t}`);
    ok(p.url().includes("boss=butcher"), "filters not in the address");
    await p.getByRole("button", { name: "Item type" }).click();
    await p.waitForTimeout(200);
    const types = await p.locator("tbody tr td:nth-child(2)").allTextContents();
    ok(JSON.stringify(types) === JSON.stringify([...types].sort((a, b) => a.localeCompare(b))), "not sorted");
    await p.getByRole("button", { name: "Clear filters" }).click();
    await p.waitForFunction(() => document.querySelectorAll("tbody tr").length >= 60);
  }),
  check("tooltip stays inside the window", async (p, go) => {
    await go("/loot");
    for (const sel of ["tbody tr:nth-child(3) td:first-child a", "tbody tr:nth-child(5) td:nth-child(6) a"]) {
      await p.locator(sel).scrollIntoViewIfNeeded();
      await p.locator(sel).hover();
      const b = await p.getByRole("tooltip").boundingBox();
      ok(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= 1360 && b.y + b.height <= 860, `clipped ${JSON.stringify(b)}`);
      await p.mouse.move(2, 2);
    }
  }),
  check("planner: owned items leave the route, and progress is kept", async (p, go) => {
    await go("/planner?build=flurry-rogue-endgame");
    const stops = p.locator("ol > li.panel");
    await stops.first().waitFor();
    const n = await stops.count();
    await p.getByLabel("I have Asheara's Khanjar").first().check();
    await p.waitForFunction((x) => document.querySelectorAll("ol > li.panel").length < x, n);
    await p.getByRole("button", { name: "One run more" }).first().click();
    await p.getByRole("button", { name: /saved plan|Save plan/ }).click();
    await again(p);
    ok((await stops.count()) < n, "owned item forgotten");
    ok((await stops.first().textContent()).includes("1 runs"), "run count forgotten");
    await go("/favorites");
    await p.getByRole("heading", { name: "Farming plans" }).waitFor();
  }),
  check("build page: variant and tab stay together in the address", async (p, go) => {
    await go("/builds/flurry-rogue-endgame");
    for (const [tab, text] of [["Skill Tree", "Find a node"], ["Paragon", "Boards, in attachment order"], ["Mercenaries", "Primary mercenary|Mercenaries"], ["War Plans", "Tree of Whispers"], ["Notes", "original on"]]) {
      await p.getByRole("tab", { name: tab }).click();
      if (text === "Find a node") await p.getByPlaceholder(text).waitFor(); else await p.locator("#build-panel").getByText(new RegExp(text)).first().waitFor();
    }
    await p.getByRole("tab", { name: "Paragon" }).click();
    const v = await p.getByLabel("Build variant").locator("option").nth(1).getAttribute("value");
    await p.getByLabel("Build variant").selectOption(v);
    ok(p.url().includes(`variant=${v}`) && p.url().includes("tab=paragon"), p.url());
    await p.getByText("isn't imported yet").waitFor();
    await again(p);
    ok((await p.getByRole("tab", { selected: true }).textContent()) === "Paragon", "tab lost");
  }),
  check("skill tree: search, plan a point, keep it", async (p, go) => {
    await go("/builds/flurry-rogue-endgame?tab=tree");
    await p.getByPlaceholder("Find a node").fill("Heartseeker");
    await p.waitForTimeout(300);
    const g = p.locator("svg[role=application] text", { hasText: /^Heartseeker$/ });
    await g.click();
    await p.getByRole("button", { name: "Add point" }).click();
    await p.getByText("1 point in your plan").waitFor();
    await again(p);
    await p.getByText("1 point in your plan").waitFor();
  }),
  check("search finds an item with the keyboard", async (p, go) => {
    await go("/");
    await p.keyboard.press("/");
    await p.keyboard.type("harlequin");
    await p.getByRole("option").first().waitFor();
    await p.keyboard.press("Enter");
    await p.waitForURL(/\/items\//);
    ok(/Harlequin/.test(await p.locator("h1").textContent()), "wrong page");
  }),
  check("Torment optimizer recalculates", async (p, go) => {
    await go("/planner/torment");
    const best = p.locator("p.text-4xl");
    await best.waitFor();
    const a = await p.locator("tbody tr").count();
    await p.getByLabel("Highest Torment you can clear").selectOption("4");
    ok((await p.locator("tbody tr").count()) < a, "rows unchanged");
    await p.getByLabel("Limit by the keys I have").check();
    await p.getByLabel(/you have$/).fill("6");
    await p.getByText(/keys run out after 6 runs/).waitFor();
  }),
  check("another season shows an empty state, not this season's data", async (p, go) => {
    await go("/loot");
    await p.getByLabel("Season").selectOption("15");
    await p.getByText("No verified data for Season 15").waitFor();
    await p.getByRole("button", { name: "Go to Season 16" }).click();
    await p.locator("tbody tr").first().waitFor();
  }),
  check("news: filter, expand, open by link", async (p, go) => {
    await go("/news");
    await p.getByRole("button", { name: "Patch notes" }).click();
    await p.locator("details summary").first().click();
    await p.getByText("Read the full article at Blizzard").first().waitFor();
    await go("/news#24316980", "load");
    await p.waitForTimeout(500);
    ok(await p.locator("details[id='24316980']").evaluate((e) => e.open), "not opened");
  }),
  check("phone: tap opens details, menu works", async (p, go) => {
    await go("/loot");
    await p.locator("ul li.panel a").first().tap();
    await p.getByRole("dialog").waitFor();
    await p.getByRole("button", { name: "Close", exact: true }).tap();
    await p.getByRole("button", { name: "Open menu" }).tap();
    await p.getByRole("link", { name: "Boss Database" }).tap();
    await p.waitForURL(/\/bosses/);
  }, phone),
  check("phone: no page scrolls sideways", async (p, go) => {
    for (const x of ["/", "/builds", "/loot", "/items", "/bosses", "/bosses/duriel", "/planner?build=flurry-rogue-endgame", "/planner/torment", "/news", "/community", "/community/class-rogue", "/favorites", "/account", "/about", "/classes/rogue", "/builds/flurry-rogue-endgame", "/builds/flurry-rogue-endgame?tab=paragon", "/items/cowl-of-the-nameless"]) {
      await go(x);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(over <= 0, `${x} overflows by ${over}px`);
    }
  }, phone),
  check("every internal link on key pages resolves", async (p, go) => {
    const seen = new Set();
    for (const x of ["/", "/loot", "/bosses", "/classes/warlock", "/builds/flurry-rogue-endgame", "/items/cowl-of-the-nameless"]) { await go(x); for (const h of await p.locator("a[href^='/']").evaluateAll((l) => l.map((a) => a.getAttribute("href").split("#")[0]))) seen.add(h); }
    const list = [...seen].filter((h) => h && !h.startsWith("/admin"));
    for (let i = 0; i < list.length; i += 16) await Promise.all(list.slice(i, i + 16).map(async (h) => { const r = await p.request.get(base + h); ok(r.ok(), `${h} → ${r.status()}`); }));
  }),
]);
await browser.close();
for (const [pass, name] of results) console.log(pass ? "pass" : "FAIL", name);
if (problems.length) console.log(`\nConsole problems:\n${[...new Set(problems)].join("\n")}`);
process.exit(results.every(([p]) => p) && !problems.length ? 0 : 1);

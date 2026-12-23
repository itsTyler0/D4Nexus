/** Admin checks. Publishes and rolls back versions, so point it at a test database only. Needs ADMIN_PASSWORD and CRON_SECRET. */
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://localhost:3000";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
const p = await ctx.newPage();
p.setDefaultTimeout(15000);
const ok = (v, m) => { if (!v) throw new Error(m); console.log("pass", m); };
const get = (x, o) => p.request.get(base + x, o);
try {
  ok(!/Record as JSON|Active corrections/.test(await (await get("/admin/data")).text()), "admin pages send nothing to signed-out visitors");
  await p.goto(`${base}/admin/data`);
  await p.waitForURL(/admin\/login/);
  ok((await get("/api/cron/news")).status() === 401, "cron route refuses requests without the secret");
  await p.goto(`${base}/admin/login`);
  await p.getByLabel("Password").fill("wrong-password");
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.getByText("That password isn't right.").waitFor();
  await p.getByLabel("Password").fill(process.env.ADMIN_PASSWORD);
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.getByRole("heading", { name: "Recent runs" }).waitFor();
  console.log("pass sign in");

  const edit = async (type, id, mode, change) => {
    await p.goto(`${base}/admin/data`);
    await p.getByLabel("Record type").selectOption(type);
    await p.getByLabel("Record id").fill(id);
    if (change) { await p.getByRole("button", { name: "Load" }).click(); await p.getByText("Loaded. Edit any field").waitFor(); const box = p.getByLabel("Record as JSON"); await box.fill(JSON.stringify(change(JSON.parse(await box.inputValue())))); }
    await p.getByLabel("What to do").selectOption(mode);
    await p.getByRole("button", { name: "Save and publish" }).click();
  };
  await p.goto(`${base}/admin/versions`);
  const before = (await p.locator("main ul > li", { hasText: "Live" }).first().textContent()).match(/Version (\d+)/)[1];
  await edit("bosses", "varshan", "edit", (x) => ({ ...x, categoryId: "nonsense" }));
  await p.getByText(/validation error/).waitFor();
  ok((await (await get("/bosses/varshan")).text()).includes("Varshan"), "a broken correction is rejected and the site stays up");
  await edit("bosses", "varshan", "edit", (x) => ({ ...x, location: "Test Location Seven" }));
  await p.getByText(/Version \d+: 1 changes, published/).waitFor();
  ok((await (await get("/bosses/varshan")).text()).includes("Test Location Seven"), "a correction reaches the public page at once");
  await p.goto(`${base}/admin/versions`);
  const row = p.locator("main ul > li", { hasText: `Version ${before}:` });
  await row.getByRole("button", { name: "Roll back to this" }).click();
  await row.getByText("Live", { exact: true }).waitFor();
  ok(!(await (await get("/bosses/varshan")).text()).includes("Test Location Seven"), "rolling back restores the old page");
  await p.goto(`${base}/admin/data`);
  await p.getByRole("button", { name: "Remove", exact: true }).first().click();
  await p.getByText("Active corrections (0)").waitFor();
  console.log("pass removing a correction");

  const build = { id: "test-import", name: "Test Import Build", classId: "rogue", season: 16, phase: "endgame", tier: null, activities: ["boss"], creator: "Tester", sourceId: "test", sourceUrl: "https://example.com", updatedAt: null, detail: "guide", variants: [{ id: "main", name: "Main", skills: ["rogue-flurry"], gear: [{ slot: "helm", itemId: "cowl-of-the-nameless", requirement: "required" }] }] };
  await p.getByLabel("Or paste it").fill(JSON.stringify([build]));
  await p.getByRole("button", { name: "Import builds" }).click();
  await p.getByText("Confirm that you have the right").waitFor();
  await p.getByLabel("Or paste it").fill(JSON.stringify([build]));
  await p.getByLabel(/I have permission/).check();
  await p.getByRole("button", { name: "Import builds" }).click();
  await p.getByText(/1 changes, published/).waitFor();
  ok((await get("/builds/test-import")).ok(), "an imported build gets its own page");
  await p.goto(`${base}/admin/data`);
  await p.getByRole("button", { name: "Remove", exact: true }).first().click();
  await p.getByText("Active corrections (0)").waitFor();
  ok((await get("/builds/test-import")).status() === 404, "removing the import removes the page");
  for (const x of ["review", "news", "sources", "versions"]) ok((await get(`/admin/${x}`)).ok(), `/admin/${x} loads`);
} catch (e) { console.log("FAIL", e.message.split("\n").slice(0, 3).join(" ")); await p.screenshot({ path: "/tmp/shots/admin-fail.png" }); process.exitCode = 1; }
await b.close();

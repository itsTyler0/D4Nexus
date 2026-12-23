/** Community, picture and moderation checks. They create and delete accounts, so use a test site and its database. */
import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";
import postgres from "postgres";
import sharp from "sharp";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const sql = postgres(process.env.DATABASE_URL);
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ok = (v, m) => { if (!v) throw new Error(m); };
const tag = randomBytes(4).toString("hex"), boss = `boss${tag}`, ann = `ann${tag}`, password = "a long test password";
const problems = [];
let failed = 0;
const step = async (label, fn) => { try { await fn(); console.log("pass", label); } catch (e) { failed++; console.log("FAIL", `${label}: ${e.message.split("\n")[0]}`); } };
const player = async (username) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, baseURL: base }), p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => problems.push(e.message));
  if (username) ok((await ctx.request.post("/api/account/signup", { data: { username, password } })).ok(), "signup");
  return p;
};
await sql`delete from auth_limits`;
const o = await player(boss), a = await player(ann), guest = await player();
await sql`update accounts set admin = true, owner = true where username = ${boss}`;
const menu = async (scope, item) => { await scope.getByRole("button", { name: "Post options" }).click(); await scope.getByRole("button", { name: item, exact: true }).click(); };
const post = (p, text) => p.locator("article").filter({ hasText: text });
let url = "";
// Pages stream, so a missing thread is told by its content, not by the status.
const isPublic = async () => (await (await guest.request.get(url)).text()).includes("Welcome in.");

await step("pictures: a portrait, an upload without its metadata, and junk refused", async () => {
  await a.goto("/account");
  await a.getByRole("button", { name: "Necromancer" }).click();
  await a.getByText("Picture saved.").waitFor();
  const file = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#a03030" } }).withExif({ IFD0: { Copyright: "secret-exif" } }).jpeg().toBuffer();
  const [me] = await sql`select id, avatar from accounts where username = ${ann}`;
  ok(me.avatar === "art:class:necromancer", me.avatar);
  await a.locator("input[type=file]").setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: file });
  await a.getByRole("button", { name: "Remove picture" }).waitFor();
  await a.waitForFunction(() => document.querySelector('header img[src^="/api/avatar/"]'));
  // Sent straight to the server, skipping the browser's own resizing.
  ok((await a.request.post("/api/account/picture", { data: { image: file.toString("base64") } })).ok(), "direct upload");
  const r = await guest.request.get(`/api/avatar/${me.id}`), body = await r.body(), info = await sharp(body).metadata();
  ok(r.headers()["content-type"] === "image/webp" && info.width === 256 && info.height === 256 && !info.exif, "not redrawn");
  ok((await a.request.post("/api/account/picture", { data: { image: Buffer.from("<svg onload=alert(1)>").toString("base64") } })).status() === 400, "junk accepted");
  ok((await a.request.post("/api/account/picture", { data: { portrait: "class:nobody" } })).status() === 400, "unknown portrait");
  ok((await guest.request.post("/api/account/picture", { data: { portrait: null } })).status() === 401, "guest upload");
});
await step("a player starts a thread, and text stays text", async () => {
  await a.goto("/community/trading");
  await a.getByRole("button", { name: "Start a thread" }).click();
  await a.getByLabel("Title").fill(`Selling runes ${tag}`);
  await a.getByLabel("Message").fill("<img src=x onerror=alert(1)>\nSee https://example.com/a?b=1.");
  await a.getByRole("button", { name: "Post thread" }).click();
  await a.waitForURL(/community\/thread\/\d+/);
  url = a.url();
  const p = post(a, "Selling").or(a.locator("article")).first();
  ok((await p.innerText()).includes("<img src=x"), "markup not shown as text");
  const l = p.getByRole("link", { name: "https://example.com/a?b=1", exact: true });
  ok((await l.getAttribute("rel")).includes("nofollow"), "link rel");
});
await step("the owner symbol shows, and guests read but can't post", async () => {
  await o.goto(url);
  await o.getByLabel("Your reply").fill("Welcome in.");
  await o.getByRole("button", { name: "Post reply" }).click();
  await post(o, "Welcome in.").getByText("Owner / Dev").first().waitFor();
  await guest.goto(url);
  await post(guest, "Welcome in.").getByText("Owner / Dev").first().waitFor();
  ok(!(await guest.getByRole("button", { name: "Post options" }).count()) && !(await guest.getByLabel("Your reply").count()), "guest controls");
  ok(!(await post(guest, "onerror").getByText("Owner / Dev").count()), "badge on the wrong player");
});
await step("staff channel, reserved names and other people's posts are protected", async () => {
  await a.goto("/community/news");
  ok(!(await a.getByRole("button", { name: "Start a thread" }).count()), "player can start news");
  ok((await guest.request.post("/api/account/signup", { data: { username: "D4Nexus_1", password } })).status() === 409, "reserved name");
  await a.goto(url);
  const reply = post(a, "Welcome in.");
  await reply.getByRole("button", { name: "Post options" }).click();
  ok(!(await reply.getByRole("button", { name: "Edit", exact: true }).count()) && !(await reply.getByRole("button", { name: "Remove", exact: true }).count()), "can edit others");
  // Aim the player's own edit form at the owner's reply. The server has to refuse.
  await a.goto(url);
  await menu(post(a, "onerror"), "Edit");
  const rid = (await a.locator("article[id^=reply-]").getAttribute("id")).slice(6);
  const form = post(a, "https").or(a.locator("article")).first().locator("form").last();
  await form.evaluate((f, id) => { f.querySelector("[name=kind]").value = "reply"; f.querySelector("[name=id]").value = id; f.querySelector("textarea").value = "hacked"; }, rid);
  await form.getByRole("button", { name: "Save" }).click();
  await a.getByText("You can only edit your own posts.").waitFor();
  ok((await sql`select body from replies where id = ${rid}`)[0].body === "Welcome in.", "edited someone else's post");
});
await step("editing, pinning, locking and searching", async () => {
  await a.goto(url);
  await menu(a.locator("article").first(), "Edit");
  await a.getByLabel("Message").fill("Two Yax for gold");
  await a.getByRole("button", { name: "Save" }).click();
  await a.getByText("edited").waitFor();
  await o.goto(url);
  await menu(o.locator("article").first(), "Pin");
  await o.getByTitle("Pinned").waitFor();
  await menu(o.locator("article").first(), "Lock");
  await o.getByTitle("Locked").waitFor();
  await a.goto(url);
  await a.getByText("This thread is locked").waitFor();
  await guest.goto(`/community?q=${tag}`);
  await guest.getByRole("link", { name: `Selling runes ${tag}` }).waitFor();
  await guest.goto("/community/general");
  ok(!(await guest.getByRole("link", { name: `Selling runes ${tag}` }).count()), "in the wrong channel");
});
await step("report, block with all posts hidden, put back, unblock", async () => {
  await o.goto(url);
  await menu(o.locator("article").first(), "Unlock");
  await o.getByTitle("Locked").waitFor({ state: "detached" });
  await a.goto(url);
  await menu(post(a, "Welcome in."), "Report");
  await a.getByLabel("What's wrong with this post?").fill("test report");
  await a.getByRole("button", { name: "Send report" }).click();
  await a.getByText("Reported.").waitFor();
  await o.goto(`/admin/community?user=${ann}`);
  await o.getByText("test report").waitFor();
  await o.getByRole("button", { name: "Dismiss report" }).click();
  await o.getByText("test report").waitFor({ state: "detached" });
  await o.getByRole("button", { name: "Block and hide all posts" }).first().click();
  await o.getByRole("button", { name: "Unblock" }).first().waitFor();
  ok(!(await isPublic()), "thread still public");
  await a.goto("/community/trading");
  await a.getByText("An admin has stopped this account from posting.").waitFor();
  await o.getByRole("button", { name: "Put back" }).first().click();
  for (let i = 0; i < 20 && !(await isPublic()); i++) await o.waitForTimeout(250);
  ok(await isPublic(), "not restored");
  await o.getByRole("button", { name: "Unblock" }).first().click();
  await o.getByRole("button", { name: "Block from posting" }).first().waitFor();
  await guest.goto("/admin/community");
  await guest.waitForURL(/admin\/login/);
});
await step("removing your own thread", async () => {
  await a.goto(url);
  await menu(a.locator("article").first(), "Remove");
  await a.getByRole("button", { name: "Remove thread" }).click();
  await a.getByText("only an admin can remove this thread").waitFor();
  await o.goto(url);
  await menu(o.locator("article").first(), "Remove");
  await o.getByRole("button", { name: "Remove thread" }).click();
  await o.waitForURL(/community\/trading/);
  ok(!(await isPublic()), "still there");
});
await step("a deleted account leaves its posts without a name", async () => {
  await sql`update threads set removed_at = null where title = ${`Selling runes ${tag}`}`;
  ok((await a.request.post("/api/account/delete", { data: { current: password } })).ok(), "delete");
  await guest.goto(url);
  await guest.getByText("Deleted account").waitFor();
});
await sql`delete from threads where title = ${`Selling runes ${tag}`}`;
await sql`delete from accounts where username in (${boss}, ${ann})`;
await sql`delete from auth_limits`;
await sql.end();
await browser.close();
if (problems.length) console.log("Page errors:", [...new Set(problems)].join("\n"));
process.exit(failed || problems.length ? 1 : 0);

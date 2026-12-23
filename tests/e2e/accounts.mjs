/** Account checks. Needs ADMIN_PASSWORD. They create and delete accounts, so point BASE_URL and DATABASE_URL at a test site and its database. */
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { chromium } from "playwright-core";
import postgres from "postgres";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const sql = postgres(process.env.DATABASE_URL);
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ok = (v, m) => { if (!v) throw new Error(m); };
const name = `t${randomBytes(5).toString("hex")}`, email = `${name}@example.com`;
let password = "first long password", failed = 0;
const problems = [];
const step = async (label, fn) => { try { await fn(); console.log("pass", label); } catch (e) { failed++; console.log("FAIL", `${label}: ${e.message.split("\n")[0]}`); } };
const device = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 850 }, baseURL: base });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => problems.push(e.message));
  return p;
};
const owned = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("companion-tracker") ?? "{}").owned ?? []);
const saved = (p) => p.getByText("Everything is saved to your account.").waitFor();
const toggle = async (p, id) => { await p.goto(`/items/${id}`); await p.waitForTimeout(900); await p.getByRole("button", { name: /own|have/i }).or(p.getByRole("checkbox", { name: /own|have/i })).first().click(); };
const signIn = async (p, login, pass = password) => {
  await p.goto("/account");
  await p.getByLabel("Username or email").fill(login);
  await p.getByLabel("Password", { exact: true }).fill(pass);
  await p.locator("form").getByRole("button", { name: "Sign in" }).click();
};
await sql`delete from auth_limits`;
const a = await device(), b = await device();
const X = "harlequin-crest", Y = "cowl-of-the-nameless";

await step("progress made before signing up goes into the new account", async () => {
  await toggle(a, X);
  ok((await owned(a)).length === 1, "not marked");
  await a.goto("/account");
  await a.getByRole("button", { name: "Create account" }).first().click();
  await a.getByLabel("Username").fill(name);
  await a.getByLabel("Password", { exact: true }).fill(password);
  await a.getByLabel("Email (optional)").fill(email);
  await a.locator("form").getByRole("button", { name: "Create account" }).click();
  await a.getByRole("heading", { name }).waitFor();
  await saved(a);
  const [r] = await sql`select data->'owned' as o from account_progress p join accounts a on a.id = p.account_id where username = ${name}`;
  ok(r.o.length === 1, "not in the database");
});
await step("wrong password is refused, the email signs in, progress arrives", async () => {
  await signIn(b, email, "not the password");
  await b.getByRole("alert").getByText("isn't right").waitFor();
  await signIn(b, email.toUpperCase());
  await b.getByRole("heading", { name }).waitFor();
  ok((await owned(b)).length === 1, "no progress");
});
await step("changes and removals travel between devices", async () => {
  await toggle(b, Y);
  await b.waitForTimeout(2500);
  await toggle(a, X); // a still has the old copy and removes X
  await a.waitForTimeout(2500);
  await b.reload({ waitUntil: "load" });
  await b.waitForTimeout(1800);
  const [x, y] = [await owned(a), await owned(b)];
  ok(x.length === 1 && y.length === 1 && x[0] === y[0], `a ${x} / b ${y}`);
});
await step("other sites, strangers and stale names are kept out", async () => {
  const post = (path, data, headers = {}) => b.request.post(`/api/account/${path}`, { data, headers });
  ok((await post("signout", {}, { origin: "https://evil.example" })).status() === 403, "cross-site allowed");
  const c = await device();
  ok((await c.request.post("/api/account/progress", { data: { data: {}, revision: 0 } })).status() === 401, "anonymous save");
  ok((await c.request.post("/api/account/signup", { data: { username: name.toUpperCase(), password } })).status() === 409, "duplicate name");
  ok((await c.request.post("/api/account/signup", { data: { username: "a b", password } })).status() === 400, "bad name");
  ok((await c.request.post("/api/account/signup", { data: { username: `${name}2`, password: "short" } })).status() === 400, "weak password");
  ok((await c.request.post("/api/account/constructor", { data: {} })).status() === 404, "odd action");
  const cookie = (await a.context().cookies()).find((k) => k.name === "player_session");
  ok(cookie.httpOnly && cookie.sameSite === "Lax", "cookie flags");
  const [r] = await sql`select password_hash h from accounts where username = ${name}`;
  ok(r.h.startsWith("scrypt$"), "password not hashed");
  ok(!(await sql`select 1 from account_sessions where token_hash = ${cookie.value}`).length, "raw session token stored");
  await c.context().close();
});
await step("only a linked account opens admin, and removing it closes admin", async () => {
  const denied = async (p, m) => {
    ok(!/Recent runs|Run now/.test(await (await p.request.get("/admin")).text()), m);
    await p.goto("/admin");
    await p.waitForURL(/admin\/login/);
  };
  ok((await b.request.post("/api/account/signup", { data: { username: `${name}x`, password, admin: true } })).status() === 200, "no signup");
  ok(!(await sql`select admin from accounts where username = ${`${name}x`}`)[0].admin, "sign-up granted admin");
  await sql`delete from accounts where username = ${`${name}x`}`;
  await signIn(b, name);
  await b.getByRole("heading", { name }).waitFor();
  await denied(a, "ordinary account got in");
  await a.getByLabel("Password").fill(process.env.ADMIN_PASSWORD);
  await a.getByRole("button", { name: "Sign in", exact: true }).click();
  await a.getByRole("button", { name: `Give ${name} admin access` }).click();
  await a.getByText(`${name} (you)`).waitFor();
  await b.goto("/account");
  await b.getByRole("link", { name: "Open admin" }).click();
  await b.getByRole("heading", { name: "Recent runs" }).waitFor();
  await a.getByRole("button", { name: "Remove access" }).click();
  await a.getByRole("button", { name: `Give ${name} admin access` }).waitFor();
  await denied(b, "still an admin after removal");
});
await step("changing the password signs out the other device", async () => {
  await a.goto("/account");
  await a.getByLabel("Current password").nth(1).fill(password);
  await a.getByLabel("New password").fill("second long password");
  await a.getByRole("button", { name: "Change password" }).click();
  await a.getByText("Password changed").waitFor();
  password = "second long password";
  await b.goto("/account");
  await b.getByText("You've been signed out").waitFor();
});
await step("a reset email arrives and its link works once", async () => {
  // Needs the site running with SMTP_URL=smtp://127.0.0.1:2525 and a DIGEST_FROM.
  const inbox = [];
  const server = createServer((c) => {
    let data = null, buf = "";
    c.write("220 test\r\n");
    c.on("error", () => {});
    c.on("data", (d) => {
      buf += d;
      for (let i; (i = buf.indexOf("\r\n")) >= 0;) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (data !== null) { if (line === ".") { inbox.push(data); data = null; c.write("250 ok\r\n"); } else data += `${line}\n`; }
        else if (/^DATA/i.test(line)) { data = ""; c.write("354 go\r\n"); }
        else c.write(/^QUIT/i.test(line) ? "221 bye\r\n" : "250 ok\r\n");
      }
    });
  }).listen(2525);
  await b.goto("/account");
  await b.getByRole("button", { name: "Forgot your password?" }).click();
  await b.getByLabel("Email on your account").fill(email);
  await b.getByRole("button", { name: "Send reset link" }).click();
  await b.getByText("a reset link is on its way").waitFor();
  for (let i = 0; i < 40 && !inbox.length; i++) await b.waitForTimeout(250);
  server.close();
  ok(inbox.length === 1 && inbox[0].includes(`To: ${email}`), "no email");
  const token = inbox[0].replace(/=\n/g, "").match(/reset#([\w-]{43})/)?.[1];
  ok(token, "no link in the email");
  ok(!(await sql`select 1 from account_resets where token_hash = ${token}`).length, "raw reset token stored");
  await b.goto(`/account/reset#${token}`);
  await b.getByLabel("New password").fill("third long password");
  await b.getByRole("button", { name: "Save new password" }).click();
  await b.getByText("Your password is changed").waitFor();
  password = "third long password";
  ok((await b.request.post("/api/account/reset", { data: { token, password: "fourth long password" } })).status() === 410, "link reused");
});
await step("signing out clears this browser, signing in brings it back", async () => {
  await b.goto("/account");
  await saved(b);
  await b.getByRole("button", { name: "Sign out" }).click();
  await b.getByLabel("Username or email").waitFor();
  ok((await owned(b)).length === 0, "progress left behind");
  await signIn(b, name);
  await b.getByRole("heading", { name }).waitFor();
  ok((await owned(b)).length === 1, "progress missing");
});
await step("guessing is cut off", async () => {
  const c = await device();
  let last = 0;
  for (let i = 0; i < 17; i++) last = (await c.request.post("/api/account/signin", { data: { login: "nobody-here", password: "guess guess" } })).status();
  ok(last === 429, `got ${last}`);
  await c.context().close();
});
await step("deleting the account removes everything", async () => {
  await b.goto("/account");
  await b.getByText("Delete account").click();
  await b.locator("details").getByLabel("Current password").fill(password);
  await b.getByRole("button", { name: "Delete my account" }).click();
  await b.getByLabel("Username or email").waitFor();
  ok(!(await sql`select 1 from accounts where username = ${name}`).length, "still there");
  ok(!(await sql`select 1 from account_progress p left join accounts a on a.id = p.account_id where a.id is null`).length, "orphaned progress");
});
await sql`delete from auth_limits`;
await sql`delete from accounts where username = ${name}`;
await sql.end();
await browser.close();
if (problems.length) console.log("Page errors:", [...new Set(problems)].join("\n"));
process.exit(failed || problems.length ? 1 : 0);

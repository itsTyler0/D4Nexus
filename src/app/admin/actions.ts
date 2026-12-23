"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { sendDigests } from "@/lib/news/digest";
import { syncNews } from "@/lib/news/sync";
import { ingest, publish, republish, type IngestResult } from "@/lib/pipeline/publish";
import { assembleDataset } from "@/lib/pipeline/build";
import { recordRun, type RunOutcome } from "@/lib/pipeline/runs";
import { applyOverrides, keyOf, type Collection } from "@/lib/pipeline/validate";
import { currentAccount } from "@/lib/server/accounts";
import { requireAdmin, signIn, signOut, tooManyTries } from "@/lib/server/auth";
import { bundledTrees, getDataset, invalidateDataset } from "@/lib/server/dataset";
import { Build, NewsCategory } from "@/lib/types";

export interface Result { ok: boolean; message: string; details?: string[] }
type Entity = (typeof s.overrides.$inferInsert)["entity"];
const EDITABLE: Collection[] = ["items", "bosses", "builds", "drops", "materials", "seasons", "patches", "classes", "changes"];
const refresh = () => { invalidateDataset(); revalidatePath("/", "layout"); };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const fail = (e: unknown): Result => ({ ok: false, message: e instanceof Error ? e.message : "Something went wrong." });
const said = (r: IngestResult): Result => { if (r.status === "success") refresh(); return { ok: r.status !== "rejected", message: r.message, details: r.status === "rejected" ? r.errors : r.status === "success" ? r.warnings.slice(0, 20) : undefined }; };

export async function login(_: Result | null, f: FormData): Promise<Result> {
  if (await tooManyTries()) return { ok: false, message: "Too many tries. Wait 15 minutes." };
  if (!(await signIn(String(f.get("password") ?? "")))) return { ok: false, message: "That password isn't right." };
  redirect("/admin");
}
/** Gives admin access to the player account signed in to this browser, and to no other. */
export async function linkAccount(): Promise<Result> {
  await requireAdmin();
  try {
    const a = await currentAccount();
    if (!a) return { ok: false, message: "Sign in to your player account in this browser first." };
    await getDb().update(s.accounts).set({ admin: true }).where(eq(s.accounts.id, a.id));
    revalidatePath("/admin", "layout");
    return { ok: true, message: `${a.username} can now open admin.` };
  } catch (e) { return fail(e); }
}
export async function unlinkAccount(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  try {
    await getDb().update(s.accounts).set({ admin: false }).where(eq(s.accounts.id, z.uuid().parse(text(f, "id"))));
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Admin access removed." };
  } catch (e) { return fail(e); }
}
export async function logout() { await signOut(); redirect("/admin/login"); }

export async function runSync(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  try {
    const job = text(f, "job");
    if (job === "news") { const r = await syncNews("manual"); if (r.status === "success") refresh(); return { ok: r.status !== "failed" && r.status !== "rejected", message: r.message }; }
    if (job === "digest") return { ok: true, message: (await sendDigests()).message };
    if (job === "dispatch") {
      const { GITHUB_SYNC_REPO: repo, GITHUB_SYNC_TOKEN: token } = process.env;
      if (!repo || !token) return { ok: false, message: "Set GITHUB_SYNC_REPO and GITHUB_SYNC_TOKEN to start a game data check from here." };
      const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/sync-game-data.yml/dispatches`, { method: "POST", headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: process.env.GITHUB_SYNC_REF ?? "main" }), signal: AbortSignal.timeout(15_000) });
      return r.ok ? { ok: true, message: "Started. The run shows up here when it finishes." } : { ok: false, message: `GitHub answered ${r.status}.` };
    }
    let out: IngestResult | null = null;
    const run = await recordRun("curated", "manual", async (): Promise<RunOutcome> => {
      out = await ingest(assembleDataset(), await bundledTrees(), { source: "curated", label: "Deployed data files" });
      return { status: out.status, message: out.message, ...(out.status === "success" ? { versionId: out.versionId } : {}) };
    });
    return out ? said(out) : { ok: false, message: run.message };
  } catch (e) { return fail(e); }
}

export async function publishVersion(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const id = z.coerce.number().int().positive().safeParse(f.get("id"));
  if (!id.success) return { ok: false, message: "Unknown version." };
  try { await publish(id.data); refresh(); return { ok: true, message: `Version ${id.data} is live.` }; } catch (e) { return fail(e); }
}

/** Finds a record in the live dataset, for the correction editor. */
export async function loadRecord(entity: string, id: string): Promise<{ json: string | null; near: string[] }> {
  await requireAdmin();
  if (!EDITABLE.includes(entity as Collection)) return { json: null, near: [] };
  const { data } = await getDataset();
  const rows = data[entity as Collection] as unknown as Record<string, unknown>[];
  const hit = rows.find((r) => keyOf(entity as Collection, r) === id);
  const t = id.toLowerCase();
  return { json: hit ? JSON.stringify(hit, null, 2) : null, near: hit || t.length < 2 ? [] : rows.map((r) => keyOf(entity as Collection, r)).filter((k) => k.toLowerCase().includes(t)).slice(0, 12) };
}
/** Tries a correction against the live data first, so a bad one is never saved. */
async function addOverrides(list: { entity: string; entityId: string; patch: Record<string, unknown>; note: string }[], label: string): Promise<Result> {
  const db = getDb();
  const { data } = await getDataset();
  const { missing } = applyOverrides(data, list);
  if (missing.length) return { ok: false, message: "No such record. Tick “new record” to create it.", details: missing };
  const ids = await db.insert(s.overrides).values(list.map((x) => ({ ...x, entity: x.entity as Entity }))).returning({ id: s.overrides.id });
  let r: IngestResult;
  try { r = await republish(label, true); } catch (e) { r = { status: "rejected", message: fail(e).message, errors: [] }; }
  if (r.status === "rejected") for (const { id } of ids) await db.delete(s.overrides).where(eq(s.overrides.id, id));
  revalidatePath("/admin", "layout");
  return said(r);
}
export async function saveOverride(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const entity = text(f, "entity"), entityId = text(f, "entityId"), mode = text(f, "mode");
  if (!EDITABLE.includes(entity as Collection) || !entityId) return { ok: false, message: "Choose a record type and enter its id." };
  try {
    let patch: Record<string, unknown> = { $delete: true };
    if (mode !== "delete") {
      const raw = z.record(z.string(), z.unknown()).safeParse(JSON.parse(text(f, "patch") || "{}"));
      if (!raw.success) return { ok: false, message: "The change must be a JSON object." };
      const { data } = await getDataset();
      const now = (data[entity as Collection] as unknown as Record<string, unknown>[]).find((r) => keyOf(entity as Collection, r) === entityId);
      // Store only what differs, so later game updates still reach the other fields.
      patch = mode === "create" ? { ...raw.data, $create: true } : Object.fromEntries(Object.entries(raw.data).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(now?.[k])));
      if (!Object.keys(patch).length) return { ok: false, message: "Nothing changed." };
      if (keyOf(entity as Collection, { ...now, ...patch }) !== entityId) return { ok: false, message: "The id in the JSON must match the record id." };
    }
    return await addOverrides([{ entity, entityId, patch, note: text(f, "note") }], `Correction: ${entity} ${entityId}`);
  } catch (e) { return e instanceof SyntaxError ? { ok: false, message: `That isn't valid JSON. ${e.message}` } : fail(e); }
}
export async function removeOverride(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const id = Number(f.get("id"));
  const db = getDb();
  try {
    await db.update(s.overrides).set({ active: false }).where(eq(s.overrides.id, id));
    const r = await republish(`Correction ${id} removed`, true);
    if (r.status === "rejected") await db.update(s.overrides).set({ active: true }).where(eq(s.overrides.id, id));
    revalidatePath("/admin", "layout");
    return said(r);
  } catch (e) { return fail(e); }
}
/** Manual import for sources that don't allow automated access. Every row is checked like any other data. */
export async function importBuilds(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  try {
    const up = f.get("file");
    const src = up instanceof File && up.size ? await up.text() : text(f, "json");
    if (src.length > 5_000_000) return { ok: false, message: "That file is too large." };
    const raw = JSON.parse(src || "null");
    const parsed = z.array(Build).min(1).safeParse(Array.isArray(raw) ? raw : [raw]);
    if (!parsed.success) return { ok: false, message: "The builds don't match the expected shape.", details: parsed.error.issues.slice(0, 20).map((i) => `${i.path.join(".")}: ${i.message}`) };
    if (f.get("permission") !== "on") return { ok: false, message: "Confirm that you have the right to import this." };
    return await addOverrides(parsed.data.map((b) => ({ entity: "builds", entityId: b.id, patch: { ...b, $create: true }, note: text(f, "note") || "Manual import" })), `Imported ${parsed.data.length} build${parsed.data.length === 1 ? "" : "s"}`);
  } catch (e) { return e instanceof SyntaxError ? { ok: false, message: "That isn't valid JSON." } : fail(e); }
}

export async function resolveConflict(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const db = getDb();
  const [c] = await db.select().from(s.conflicts).where(eq(s.conflicts.id, text(f, "id")));
  if (!c) return { ok: false, message: "That conflict no longer exists." };
  const pick = text(f, "pick");
  try {
    let msg = "Dismissed. The data stays as it is.";
    if (pick.startsWith("confirm:") || pick.startsWith("reject:")) {
      const [verb, bossId] = pick.split(":");
      const claim = c.claims.find((x) => x.bossId === bossId);
      if (!claim) return { ok: false, message: "Unknown claim." };
      const patch = verb === "reject" ? { $delete: true } : { $create: true, itemId: c.itemId, bossId, scope: "targeted", confidence: "confirmed", citations: claim.citations };
      const r = await addOverrides([{ entity: "drops", entityId: `${c.itemId}@${bossId}`, patch, note: c.question }], `Conflict settled: ${c.itemId}`);
      if (!r.ok) return r;
      msg = r.message;
    }
    await db.update(s.conflicts).set({ status: pick === "dismiss" ? "dismissed" : "resolved", resolution: pick, resolvedAt: new Date() }).where(eq(s.conflicts.id, c.id));
    revalidatePath("/admin", "layout");
    return { ok: true, message: msg };
  } catch (e) { return fail(e); }
}
export async function verifyChange(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const key = text(f, "key");
  const { data } = await getDataset();
  if (!data.changes.some((c) => keyOf("changes", c as unknown as Record<string, unknown>) === key)) return { ok: false, message: "Unknown change." };
  if (f.get("undo")) await getDb().delete(s.verifiedChanges).where(eq(s.verifiedChanges.key, key));
  else await getDb().insert(s.verifiedChanges).values({ key }).onConflictDoNothing();
  refresh();
  return { ok: true, message: f.get("undo") ? "Marked unchecked." : "Marked as checked." };
}
export async function saveNews(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const p = z.object({ id: z.string().min(1), title: z.string().min(3).max(300), summary: z.string().max(600), category: NewsCategory }).safeParse({ id: text(f, "id"), title: text(f, "title"), summary: text(f, "summary"), category: text(f, "category") });
  if (!p.success) return { ok: false, message: "Check the title, summary and category." };
  const { id, ...set } = p.data;
  await getDb().update(s.newsArticles).set({ ...set, major: f.get("major") === "on", keyPoints: text(f, "points").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12), reviewed: true, updatedAt: new Date() }).where(eq(s.newsArticles.id, id));
  if (f.get("links") === "on") await getDb().update(s.newsLinks).set({ verified: true }).where(eq(s.newsLinks.newsId, id));
  refresh();
  return { ok: true, message: "Saved." };
}
export async function saveSource(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const p = z.object({ id: z.string().regex(/^[a-z0-9-]{2,40}$/), name: z.string().min(2).max(100), url: z.url({ protocol: /^https$/ }), mode: z.enum(["manual", "link"]), permission: z.string().min(10).max(500) }).safeParse({ id: text(f, "id"), name: text(f, "name"), url: text(f, "url"), mode: text(f, "mode"), permission: text(f, "permission") });
  if (!p.success) return { ok: false, message: "Use a short lowercase id, an https address, and a sentence on what permission you have." };
  const added = await getDb().insert(s.dataSources).values(p.data).onConflictDoNothing().returning({ id: s.dataSources.id });
  revalidatePath("/admin", "layout");
  return added.length ? { ok: true, message: "Source added." } : { ok: false, message: "That id is already used." };
}
export async function toggleSource(_: Result | null, f: FormData): Promise<Result> {
  await requireAdmin();
  const on = f.get("enabled") === "1";
  await getDb().update(s.dataSources).set({ enabled: on }).where(eq(s.dataSources.id, text(f, "id")));
  revalidatePath("/admin", "layout");
  return { ok: true, message: on ? "Turned on." : "Turned off." };
}

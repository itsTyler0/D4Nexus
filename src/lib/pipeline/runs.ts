import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

export type Trigger = "schedule" | "manual" | "deploy";
export interface RunOutcome { status: "success" | "unchanged" | "rejected"; message: string; versionId?: number; cursor?: string }

export class PermanentError extends Error {}

/** Retries with exponential backoff. A PermanentError (403, bad payload) is not retried. */
export async function withRetry<T>(fn: (attempt: number) => Promise<T>, { attempts = 3, baseMs = 800 } = {}): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await fn(n);
    } catch (e) {
      if (n >= attempts || e instanceof PermanentError) throw e;
      await new Promise((r) => setTimeout(r, baseMs * 2 ** (n - 1)));
    }
  }
}

/** Runs a source job and records the outcome. A failure leaves the last good data in place. */
export async function recordRun(sourceId: string, trigger: Trigger, job: (attempt: number) => Promise<RunOutcome>) {
  const db = getDb();
  const [source] = await db.select({ enabled: s.dataSources.enabled }).from(s.dataSources).where(eq(s.dataSources.id, sourceId));
  if (source && !source.enabled) return { runId: null, status: "unchanged" as const, message: "This source is turned off." };
  const [run] = await db.insert(s.syncRuns).values({ sourceId, trigger }).returning({ id: s.syncRuns.id });
  let attempts = 0;
  const finish = async (set: Partial<typeof s.syncRuns.$inferInsert>) => {
    await db.update(s.syncRuns).set({ ...set, attempts, finishedAt: new Date() }).where(eq(s.syncRuns.id, run.id));
  };
  try {
    const out = await withRetry((n) => ((attempts = n), job(n)));
    await finish({ status: out.status, message: out.message, versionId: out.versionId });
    const ok = out.status !== "rejected";
    await db.update(s.dataSources).set({ lastCheckedAt: new Date(), ...(ok ? { lastSuccessAt: new Date() } : {}), ...(ok && out.cursor ? { cursor: out.cursor } : {}) }).where(eq(s.dataSources.id, sourceId));
    return { runId: run.id, ...out };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await finish({ status: "failed", message });
    await db.update(s.dataSources).set({ lastCheckedAt: new Date() }).where(eq(s.dataSources.id, sourceId));
    return { runId: run.id, status: "failed" as const, message };
  }
}

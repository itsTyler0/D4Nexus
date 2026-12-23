import { hasDatabase } from "@/db";
import { mailReady } from "@/lib/mail";
import { currentAccount, loadProgress } from "@/lib/server/accounts";

export async function GET() {
  const headers = { "cache-control": "private, no-store" };
  if (!hasDatabase()) return Response.json({ enabled: false }, { headers });
  try {
    const a = await currentAccount();
    return Response.json({ enabled: true, resetByEmail: mailReady(), user: a && { username: a.username, email: a.email, admin: a.admin }, progress: a && (await loadProgress(a.id)) }, { headers });
  } catch (e) {
    console.error("[account]", e instanceof Error ? e.message : e);
    return Response.json({ message: "Accounts can't be reached right now." }, { status: 503, headers });
  }
}

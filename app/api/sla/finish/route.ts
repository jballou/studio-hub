import { creativeSession, errorResponse } from "@/lib/jira/session";
import { finishDates, lastActivity, deliveredFor } from "@/lib/store/finish";

const KEY_RE = /^[A-Z][A-Z0-9]+-\d+$/;

/** POST { tickets: [{ key, resolved }] }  When each closed ticket was really finished, where that is earlier than its close date. Creative team only. */
export async function POST(req: Request) {
  try {
    const s = await creativeSession(req);
    const b = await req.json().catch(() => ({}));
    const tickets = (Array.isArray(b.tickets) ? b.tickets : [])
      .map((t: { key?: unknown; resolved?: unknown }) => ({ key: String(t?.key ?? ""), resolved: String(t?.resolved ?? "") }))
      .filter((t: { key: string; resolved: string }) => KEY_RE.test(t.key) && /^\d{4}-\d{2}-\d{2}/.test(t.resolved))
      .slice(0, 600);
    return Response.json({ finish: await finishDates(s.auth, tickets) });
  } catch (e) {
    return errorResponse(e);
  }
}

/** GET ?key=  What to suggest as the finish day when a ticket is being closed now: the last real activity on it. */
export async function GET(req: Request) {
  try {
    const s = await creativeSession(req);
    const key = (new URL(req.url).searchParams.get("key") ?? "").toUpperCase();
    if (!KEY_RE.test(key)) return Response.json({ suggested: null, set: null });
    const [act, set] = await Promise.all([lastActivity(s.auth, [{ key, resolved: null }]), deliveredFor([key])]);
    return Response.json({ suggested: act[key] ?? null, set: set[key] ?? null });
  } catch (e) {
    return errorResponse(e);
  }
}

import { waitUntil } from "@vercel/functions";
import { creativeSession, errorResponse, jiraSession } from "@/lib/jira/session";
import { recordDownload, recordVisit, usageReport } from "@/lib/store/usage";
import { normalizePath } from "@/lib/usage/pages";

/** POST  The page reports a visit ({ path, ms, view, session }) or a saved file ({ download: { kind, id, name } }). Any signed-in person. */
export async function POST(req: Request) {
  try {
    const s = await jiraSession(req);
    const b = await req.json().catch(() => ({}));
    const who = { id: s.accountId || s.email, department: s.department, creative: s.role === "creative" };
    if (b.download && typeof b.download === "object") {
      const d = b.download as { kind?: unknown; id?: unknown; name?: unknown };
      if (["logos", "icons", "type", "colors"].includes(String(d.kind)) && d.id && d.name) waitUntil(recordDownload(who, { kind: String(d.kind), id: String(d.id), name: String(d.name) }).catch(() => {}));
    } else {
      const path = normalizePath(String(b.path ?? ""));
      if (path) waitUntil(recordVisit(who, { path, ms: Number(b.ms) || 0, view: !!b.view, session: !!b.session }).catch(() => {}));
    }
    return new Response(null, { status: 204 });
  } catch (e) {
    return errorResponse(e);
  }
}

/** GET /api/usage?days=30  The totals for the creative team and admins. */
export async function GET(req: Request) {
  try {
    await creativeSession(req);
    const q = new URL(req.url).searchParams;
    return Response.json(await usageReport(Number(q.get("days")) || 30, q.get("exclude") === "creative"), { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (e) {
    return errorResponse(e);
  }
}

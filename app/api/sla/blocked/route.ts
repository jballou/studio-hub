import { creativeSession, errorResponse } from "@/lib/jira/session";
import { blockedDaysFor } from "@/lib/store/sla";

/** POST { keys }  Days each of these tickets spent blocked. The creative team and admins only. */
export async function POST(req: Request) {
  try {
    await creativeSession(req);
    const b = await req.json().catch(() => ({}));
    const keys = (Array.isArray(b.keys) ? b.keys : []).map(String).filter((k: string) => /^[A-Z][A-Z0-9]+-\d+$/.test(k)).slice(0, 1000);
    return Response.json({ blocked: await blockedDaysFor(keys) });
  } catch (e) {
    return errorResponse(e);
  }
}

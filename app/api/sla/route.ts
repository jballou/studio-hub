import { adminSession, errorResponse, jiraSession } from "@/lib/jira/session";
import { getSlaTargets, setSlaTargets } from "@/lib/store/sla";

/** GET  The SLA targets admins have set (types left out use the defaults). Any signed-in person. */
export async function GET(req: Request) {
  try {
    await jiraSession(req);
    return Response.json({ targets: await getSlaTargets() });
  } catch (e) {
    return errorResponse(e);
  }
}

/** PUT { targets }  Admins only. */
export async function PUT(req: Request) {
  try {
    const s = await adminSession(req);
    const b = await req.json().catch(() => ({}));
    return Response.json({ targets: await setSlaTargets(s.email, b.targets) });
  } catch (e) {
    return errorResponse(e);
  }
}

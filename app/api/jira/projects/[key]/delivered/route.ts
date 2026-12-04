import { errorResponse, jiraSession } from "@/lib/jira/session";
import { setDelivered } from "@/lib/store/finish";
import { AdminError } from "@/lib/store/users";

/** PUT { on: "YYYY-MM-DD" | null }  Records the day the work was really delivered (null clears it). Creative team only. */
export async function PUT(req: Request, ctx: { params: Promise<{ key: string }> }) {
  try {
    const { key: raw } = await ctx.params;
    const key = decodeURIComponent(raw).toUpperCase();
    const s = await jiraSession(req);
    if (s.role !== "creative") throw new AdminError(403, "Only the creative team can set a delivered date.");
    const body = await req.json().catch(() => ({}));
    const on = body.on === null ? null : String(body.on ?? "");
    return Response.json({ on: await setDelivered({ accountId: s.accountId, name: s.name || s.email }, key, on) });
  } catch (e) {
    return errorResponse(e);
  }
}

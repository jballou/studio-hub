import { errorResponse, jiraSession } from "@/lib/jira/session";
import { beat, online } from "@/lib/store/presence";

/**
 * POST: "I'm here". Returns who else is here. Only the creative team and admins are shown the list;
 * requesters report in but are told nothing about who else is online.
 */
export async function POST(req: Request) {
  try {
    const s = await jiraSession(req);
    await beat({ id: s.accountId, name: s.name || s.email, role: s.role });
    return Response.json({ online: s.role === "creative" ? await online() : [] });
  } catch (e) {
    return errorResponse(e);
  }
}

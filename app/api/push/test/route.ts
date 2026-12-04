import { errorResponse, jiraSession } from "@/lib/jira/session";
import { sendPush } from "@/lib/store/push";

/** POST: sends a test banner to your own browsers. */
export async function POST(req: Request) {
  try {
    const s = await jiraSession(req);
    const sent = await sendPush([s.accountId], { title: "Creative Hub", body: "Desktop notifications are on. This is how they'll look.", url: "/account#notifications", tag: `test-${Date.now()}` }, null);
    return Response.json({ sent });
  } catch (e) { return errorResponse(e); }
}

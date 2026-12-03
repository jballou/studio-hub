import { errorResponse, jiraSession } from "@/lib/jira/session";
import { addSubscription, pushConfigured, pushState, removeSubscription, setPrefs } from "@/lib/store/push";

/** GET: whether desktop notifications can be turned on here, how many browsers are on, and the person's choices. */
export async function GET(req: Request) {
  try {
    const s = await jiraSession(req);
    return Response.json({ configured: pushConfigured(), publicKey: process.env.VAPID_PUBLIC_KEY ?? null, ...(await pushState(s.accountId)) });
  } catch (e) { return errorResponse(e); }
}

/** POST { subscription }: turn on for this browser. */
export async function POST(req: Request) {
  try {
    const s = await jiraSession(req);
    const b = await req.json().catch(() => ({}));
    await addSubscription(s.accountId, b.subscription ?? {});
    return Response.json(await pushState(s.accountId));
  } catch (e) { return errorResponse(e); }
}

/** PUT { blocks?, review? }: change what is sent. */
export async function PUT(req: Request) {
  try {
    const s = await jiraSession(req);
    const b = await req.json().catch(() => ({}));
    await setPrefs(s.accountId, { blocks: b.blocks, review: b.review });
    return Response.json(await pushState(s.accountId));
  } catch (e) { return errorResponse(e); }
}

/** DELETE { endpoint }: turn off for this browser. */
export async function DELETE(req: Request) {
  try {
    const s = await jiraSession(req);
    const b = await req.json().catch(() => ({}));
    await removeSubscription(s.accountId, String(b.endpoint ?? ""));
    return Response.json(await pushState(s.accountId));
  } catch (e) { return errorResponse(e); }
}

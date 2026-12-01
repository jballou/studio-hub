import { JiraError } from "@/lib/jira/client";
import { errorResponse, jiraSession } from "@/lib/jira/session";
import { deleteDraft, listDrafts, saveDraft } from "@/lib/store/drafts";

/** GET: my saved drafts, newest first. */
export async function GET(req: Request) {
  try {
    const s = await jiraSession(req);
    return Response.json({ drafts: await listDrafts(s.accountId) });
  } catch (e) {
    return errorResponse(e);
  }
}

/** PUT { id?, kind, title, answers }: saves (or updates) a draft. */
export async function PUT(req: Request) {
  try {
    const s = await jiraSession(req);
    const b = await req.json().catch(() => ({}));
    const draft = await saveDraft(s.accountId, { id: typeof b.id === "string" ? b.id : undefined, kind: String(b.kind ?? ""), title: String(b.title ?? ""), answers: b.answers });
    return Response.json({ draft });
  } catch (e) {
    return errorResponse(e instanceof Error && /^(bad|too)/.test(e.message) ? new JiraError(400, e.message === "too big" ? "That draft is too large to save." : "That draft couldn't be saved.") : e);
  }
}

/** DELETE ?id=…: removes one draft. */
export async function DELETE(req: Request) {
  try {
    const s = await jiraSession(req);
    await deleteDraft(s.accountId, new URL(req.url).searchParams.get("id") ?? "");
    return new Response(null, { status: 204 });
  } catch (e) {
    return errorResponse(e);
  }
}

import { cached } from "@/lib/jira/cache";
import { LIST_FIELDS, searchIssuesPaged } from "@/lib/jira/client";
import { PROJECT_KEY, toProject } from "@/lib/jira/map";
import { errorResponse, jiraSession } from "@/lib/jira/session";

/** GET /api/jira/mine  My open tickets, soonest deadline first, plus ones I closed in the last 90 days (for completion and on-time numbers). */
export async function GET(req: Request) {
  try {
    const s = await jiraSession(req);
    const { value: projects, stale } = await cached(s.accountId, "mine", 60_000, async () => {
      const issues = await searchIssuesPaged(s.auth, `project = ${PROJECT_KEY} AND assignee = currentUser() AND (statusCategory != Done OR resolutiondate >= -90d) ORDER BY duedate ASC, updated DESC`, LIST_FIELDS, 300);
      return issues.map(toProject);
    });
    return Response.json({ projects, stale });
  } catch (e) {
    return errorResponse(e);
  }
}

import { cached } from "@/lib/jira/cache";
import { JiraError, searchIssues } from "@/lib/jira/client";
import { toCalendarItem } from "@/lib/jira/map";
import { errorResponse, jiraSession, visibilityClause, withCcFallback } from "@/lib/jira/session";

/** GET /api/jira/calendar?jql=...&dateField=duedate  Calendar items from a JQL query, run as the signed-in user. Cached for two minutes. */
export async function GET(req: Request) {
  try {
    const s = await jiraSession(req);
    const p = new URL(req.url).searchParams;
    const jql = (p.get("jql") ?? "").trim();
    const dateField = p.get("dateField") ?? "duedate";
    if (!jql || jql.length > 1000) throw new JiraError(400, "Provide a JQL query.");
    if (!/^(duedate|customfield_\d+)$/.test(dateField)) throw new JiraError(400, "Unsupported date field.");
    const source = { id: p.get("sourceId") ?? "jira", name: p.get("sourceName") ?? "Jira" };
    const { value, stale } = await cached(s.accountId, `calendar|${jql}|${dateField}|${source.id}`, 120_000, async () => {
      // Only what a calendar chip and its panel show: no reporter or Cc people (Jira charges extra for each person).
      const fields = [...new Set(["summary", "status", "issuetype", "assignee", "description", dateField])];
      // The query comes from the page, so a requester's is narrowed here to the tickets they submitted or are copied on.
      const [where, order] = jql.split(/\s+ORDER\s+BY\s+/i);
      const limited = (cc: boolean) => (s.role === "requester" ? `(${where}) AND ${visibilityClause("requester", cc)}${order ? ` ORDER BY ${order}` : ""}` : jql);
      const issues = await withCcFallback((cc) => searchIssues(s.auth, limited(cc), fields, 100));
      const items = issues.map((i) => toCalendarItem(i, dateField, source)).filter((i) => i !== null);
      return { items, skipped: issues.length - items.length };
    });
    return Response.json({ ...value, stale });
  } catch (e) {
    return errorResponse(e);
  }
}

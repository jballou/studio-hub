import { isJira } from "@/lib/data/mode";
import { demoJiraItems, demoLaunchCsv, demoSocialCsv } from "./demo";
import { ingestSheet } from "./sheet";
import type { CalendarSource, SourceResult } from "./types";

const KEY = "calendar-sources-v1";

const BUILTIN: CalendarSource[] = [
  { id: "demo-social", name: "Social plan (sample sheet)", kind: "sheet", defaultType: "social", builtin: true },
  { id: "demo-launches", name: "PR, events & launches (sample sheet)", kind: "sheet", defaultType: "other", builtin: true },
  { id: "jira-mine", name: "My projects (Jira, sample)", kind: "jira", defaultType: "other", jql: "project = MKTGCRTV AND duedate is not EMPTY", dateField: "Due date", builtin: true },
  { id: "jira-mktgcrtv", name: "All projects (Jira, sample)", kind: "jira", defaultType: "other", jql: "project = MKTGCRTV AND duedate is not EMPTY", dateField: "Due date", builtin: true },
];

const OPEN_DUE = "project = MKTGCRTV AND duedate is not EMPTY AND statusCategory != Done";
const JIRA_ALL: CalendarSource = { id: "jira-mktgcrtv", name: "All projects (Jira)", kind: "jira", defaultType: "other", builtin: true, jql: `${OPEN_DUE} ORDER BY duedate ASC`, dateField: "duedate" };
/** What the calendar shows by default. Requesters' queries are narrowed on the server to what they submitted or are copied on, so they need no extra clause. */
const jiraMine = (requester: boolean): CalendarSource => ({
  id: "jira-mine", name: "My projects (Jira)", kind: "jira", defaultType: "other", builtin: true, dateField: "duedate",
  jql: `${OPEN_DUE}${requester ? "" : " AND (assignee = currentUser() OR reporter = currentUser())"} ORDER BY duedate ASC`,
});

/** "mine": my projects and tasks (always on). "all": every project I can see. "linked": sheets and any Jira queries added under Sources. */
export type SourceGroup = "mine" | "all" | "linked";
export const groupOf = (s: Pick<CalendarSource, "id">): SourceGroup => (s.id === "jira-mine" || s.id === "my-tasks" ? "mine" : s.id === "jira-mktgcrtv" ? "all" : "linked");

export function loadSources(requester = false): CalendarSource[] {
  let saved: CalendarSource[] = [];
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { /* ignore corrupt data */ }
  return [...(isJira ? [jiraMine(requester), JIRA_ALL] : BUILTIN), ...saved];
}

export function saveUserSources(all: CalendarSource[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(all.filter((s) => !s.builtin))); return true; } catch { return false; }
}

export async function fetchSheetCsv(url: string): Promise<string> {
  const res = await fetch(`/api/sheet-csv?url=${encodeURIComponent(url)}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: "Couldn't load the sheet." }));
    throw new Error(body.error ?? "Couldn't load the sheet.");
  }
  return res.text();
}

export async function loadSource(src: CalendarSource): Promise<SourceResult> {
  const fail = (error: string): SourceResult => ({ sourceId: src.id, items: [], warnings: [], error, loadedAt: new Date().toISOString() });
  try {
    if (src.id === "demo-social") return ingestSheet(demoSocialCsv(), src);
    if (src.id === "demo-launches") return ingestSheet(demoLaunchCsv(), src);
    if (src.kind === "jira" && isJira) {
      const qs = new URLSearchParams({ jql: src.jql ?? "", dateField: src.dateField ?? "duedate", sourceId: src.id, sourceName: src.name });
      const res = await fetch(`/api/jira/calendar?${qs}`, { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) return fail("Sign in again to load Jira.");
      if (!res.ok) return fail(body.error ?? `Jira request failed (${res.status}).`);
      return { sourceId: src.id, items: body.items, warnings: body.skipped ? [`${body.skipped} tickets skipped: no date.`] : [], loadedAt: new Date().toISOString() };
    }
    if (src.kind === "jira") {
      // Real adapter: query Jira with the signed-in user's token using src.jql and src.dateField.
      const sample = demoJiraItems();
      const items = src.id === "jira-mktgcrtv" ? sample : src.id === "jira-mine" ? sample.filter((i) => i.owner === "Avery Chen").map((i) => ({ ...i, id: `jira-mine:${i.jiraKey}`, sourceId: src.id, sourceName: src.name })) : [];
      return { sourceId: src.id, items, warnings: ["Sample data. Live Jira sync needs Atlassian sign-in."], loadedAt: new Date().toISOString() };
    }
    const text = src.csv ?? (src.url ? await fetchSheetCsv(src.url) : "");
    if (!text) return fail("No sheet link or CSV on this source.");
    return ingestSheet(text, src);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Couldn't load this source.");
  }
}

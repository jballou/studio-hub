// When work was really finished, as opposed to when someone got around to closing the ticket.
// Order of trust: a date a person set (at close time, or later in cleanup), then the last real activity found on the
// ticket (a move into a feedback or delivered status, a review comment), then Jira's own resolution date.
import { searchIssuesWithChangelog, type JiraAuth } from "@/lib/jira/client";
import type { Thread } from "@/lib/types";
import { readDoc, updateDoc } from "./doc";
import { AdminError, audit } from "./users";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY_RE = /^[A-Z][A-Z0-9]+-\d+$/;
const day = (iso: string) => iso.slice(0, 10);
const todayUtc = () => new Date().toISOString().slice(0, 10);

// ---- Dates people set ----
type Set1 = { on: string; by: string; at: string };
type DeliveredDoc = { byKey: Record<string, Set1> };
const emptyDelivered = (): DeliveredDoc => ({ byKey: {} });

export async function deliveredFor(keys: string[]): Promise<Record<string, string>> {
  try {
    const { data } = await readDoc<DeliveredDoc>("delivered-on", emptyDelivered);
    const out: Record<string, string> = {};
    for (const k of keys) if (data.byKey[k]) out[k] = data.byKey[k].on;
    return out;
  } catch { return {}; }
}

/** Sets (or, with null, clears) the day the work was really delivered. It can't be in the future. */
export async function setDelivered(actor: { accountId: string; name: string }, key: string, on: string | null): Promise<string | null> {
  if (!KEY_RE.test(key)) throw new AdminError(400, "That doesn't look like a Jira key.");
  if (on !== null && (!DAY.test(on) || Number.isNaN(Date.parse(`${on}T12:00:00Z`)))) throw new AdminError(400, "Enter a date.");
  if (on !== null && on > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) throw new AdminError(400, "The delivered date can't be in the future.");
  await updateDoc<DeliveredDoc, null>("delivered-on", emptyDelivered, (d) => {
    const next = { ...d.byKey };
    if (on === null) delete next[key]; else next[key] = { on, by: actor.accountId, at: new Date().toISOString() };
    return { data: { byKey: next }, result: null };
  });
  await audit({ actor: actor.accountId, action: "ticket.delivered", target: key, detail: on ? `Delivered on ${on}` : "Cleared delivered date" });
  return on;
}

// ---- Last real activity ----
const LATE_STAGE = /feedback|review|deliver|ready|approv|handoff|hand-off/i;
const FINAL = /^(done|closed|resolved|complete|completed|cancel|won.?t do|duplicate|declined|rejected)/i;

type Seen = { resolved: string; on: string | null };
type SeenDoc = { byKey: Record<string, Seen> };
const emptySeen = (): SeenDoc => ({ byKey: {} });

async function hubCommentDays(key: string): Promise<string[]> {
  try {
    const { data } = await readDoc<{ assets: { id: string; projectKey: string; versionIds: string[] }[]; versions: { id: string; assetId: string }[] }>("review-assets", () => ({ assets: [], versions: [] }));
    const ids = data.versions.filter((v) => data.assets.some((a) => a.id === v.assetId && a.projectKey === key)).map((v) => v.id).slice(0, 40);
    const days: string[] = [];
    for (const id of ids) {
      const { data: t } = await readDoc<{ threads: Thread[] }>(`review-threads-${id}`, () => ({ threads: [] }));
      for (const th of t.threads) for (const c of th.comments) if (c.createdAt) days.push(day(c.createdAt));
    }
    return days;
  } catch { return []; }
}

/**
 * The last day something real happened on each ticket before `resolved` (its close date, or today for one still open):
 * its last move into a feedback / review / delivered status, or its last review comment in the Hub.
 * Null when nothing like that is on record. Closed tickets are remembered, because their history doesn't change.
 */
export async function lastActivity(a: JiraAuth, tickets: { key: string; resolved: string | null }[]): Promise<Record<string, string | null>> {
  const out: Record<string, string | null> = {};
  let seen: SeenDoc = emptySeen();
  try { seen = (await readDoc<SeenDoc>("finish-activity", emptySeen)).data; } catch { /* fall through to computing */ }
  const todo: { key: string; resolved: string | null }[] = [];
  for (const t of tickets) {
    const s = seen.byKey[t.key];
    if (t.resolved && s && s.resolved === t.resolved) out[t.key] = s.on; else todo.push(t);
  }
  const fresh: Record<string, Seen> = {};
  for (let i = 0; i < todo.length; i += 40) {
    const batch = todo.slice(i, i + 40);
    let issues: Awaited<ReturnType<typeof searchIssuesWithChangelog>> = [];
    try { issues = await searchIssuesWithChangelog(a, `key in (${batch.map((t) => t.key).join(",")})`, ["summary"], 40); } catch { /* no history: activity stays unknown */ }
    for (const t of batch) {
      const limit = t.resolved ?? todayUtc();
      const issue = issues.find((x) => x.key === t.key);
      const days: string[] = [];
      for (const h of issue?.changelog?.histories ?? []) {
        for (const it of h.items) {
          if (it.field !== "status") continue;
          const to = it.toString ?? "";
          if (LATE_STAGE.test(to) && !FINAL.test(to)) days.push(day(h.created));
        }
      }
      days.push(...(await hubCommentDays(t.key)));
      const best = days.filter((d) => d <= limit).sort().pop() ?? null;
      out[t.key] = best;
      if (t.resolved && issue) fresh[t.key] = { resolved: t.resolved, on: best };
    }
  }
  if (Object.keys(fresh).length) {
    try { await updateDoc<SeenDoc, null>("finish-activity", emptySeen, (d) => ({ data: { byKey: { ...d.byKey, ...fresh } }, result: null })); } catch { /* cache only */ }
  }
  return out;
}

export type FinishInfo = { on: string; source: "set" | "activity" };

/** The finish day for each closed ticket, only where it is earlier than Jira's close date. */
export async function finishDates(a: JiraAuth, tickets: { key: string; resolved: string }[]): Promise<Record<string, FinishInfo>> {
  const set = await deliveredFor(tickets.map((t) => t.key));
  const need = tickets.filter((t) => !set[t.key]);
  const seen = need.length ? await lastActivity(a, need) : {};
  const out: Record<string, FinishInfo> = {};
  for (const t of tickets) {
    const s = set[t.key];
    if (s) { out[t.key] = { on: s, source: "set" }; continue; }
    const act = seen[t.key];
    if (act && act < day(t.resolved)) out[t.key] = { on: act, source: "activity" };
  }
  return out;
}

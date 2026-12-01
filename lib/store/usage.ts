// How people use the Hub, kept as small daily counters in Redis (no person-level history).
// One hash per day. Fields:  v views · s sessions · t ms on pages · dl downloads · qn searches
//   p|<page>|v and p|<page>|t     views and time per page
//   u|<department>|<person>       page views per person (a person's count is how many pages they opened)
//   d|<department>|s|v|t|dl       the same totals per department
//   a|<kind>:<id>                 downloads per asset;  names live in one shared hash
//   q|<term> and qz|<term>        searches, and searches that found nothing
import { PREFIX, redisClientForFiles, storeKind } from "./doc";

export const usageAvailable = () => storeKind === "Upstash Redis";
const KEEP_SECONDS = 400 * 24 * 3600;
const dayKey = (d: string) => `hub:${PREFIX}usage:${d}`;
/** The same counters for everyone except the creative team, so the dashboard can leave them out. Only people who aren't creatives are written here. */
const outsideKey = (d: string) => `hub:${PREFIX}usage-outside:${d}`;
const keysFor = (who: Who, d: string) => (who.creative ? [dayKey(d)] : [dayKey(d), outsideKey(d)]);
const NAMES = `hub:${PREFIX}usage:names`;
const today = () => new Date().toISOString().slice(0, 10);
const clean = (s: string, max = 40) => s.replace(/[|\n\r]/g, " ").trim().slice(0, max);
import { DEPT_NONE } from "@/lib/usage/shared";
export { DEPT_NONE };
const deptOf = (d?: string) => clean(d ?? "") || DEPT_NONE;

export type Who = { id: string; department?: string; /** on the creative team (or an admin) */ creative?: boolean };

export async function recordVisit(who: Who, v: { path: string; ms: number; view: boolean; session: boolean }): Promise<void> {
  if (!usageAvailable()) return;
  const day = today();
  const dept = deptOf(who.department);
  const ms = Math.max(0, Math.min(30 * 60_000, Math.round(v.ms)));
  const p = redisClientForFiles().pipeline();
  for (const k of keysFor(who, day)) {
    if (v.view) p.hincrby(k, "v", 1).hincrby(k, `p|${v.path}|v`, 1).hincrby(k, `u|${dept}|${clean(who.id, 80)}`, 1).hincrby(k, `d|${dept}|v`, 1);
    if (v.session) p.hincrby(k, "s", 1).hincrby(k, `d|${dept}|s`, 1);
    if (ms) p.hincrby(k, "t", ms).hincrby(k, `p|${v.path}|t`, ms).hincrby(k, `d|${dept}|t`, ms);
    p.expire(k, KEEP_SECONDS);
  }
  await p.exec();
}

export async function recordDownload(who: Who, a: { kind: string; id: string; name: string }): Promise<void> {
  if (!usageAvailable()) return;
  const key = `${clean(a.kind, 20)}:${clean(a.id, 100)}`;
  const r = redisClientForFiles();
  const p = r.pipeline();
  for (const k of keysFor(who, today())) p.hincrby(k, "dl", 1).hincrby(k, `a|${key}`, 1).hincrby(k, `d|${deptOf(who.department)}|dl`, 1).expire(k, KEEP_SECONDS);
  await p.hset(NAMES, { [key]: JSON.stringify({ n: clean(a.name, 120), k: clean(a.kind, 20) }) }).exec();
}

export async function recordSearch(who: Who, term: string, found: number): Promise<void> {
  if (!usageAvailable()) return;
  const t = clean(term.toLowerCase(), 60);
  if (t.length < 2) return;
  const p = redisClientForFiles().pipeline();
  for (const k of keysFor(who, today())) {
    p.hincrby(k, "qn", 1).hincrby(k, `q|${t}`, 1);
    if (!found) p.hincrby(k, `qz|${t}`, 1);
    p.expire(k, KEEP_SECONDS);
  }
  await p.exec();
}

export type UsageReport = {
  available: boolean;
  days: { day: string; sessions: number; views: number; downloads: number; people: number }[];
  totals: { sessions: number; views: number; downloads: number; people: number; searches: number; avgSeconds: number | null };
  pages: { path: string; views: number; avgSeconds: number | null }[];
  assets: { key: string; kind: string; name: string; n: number }[];
  searches: { q: string; n: number; none: number }[];
  departments: { name: string; people: number; sessions: number; views: number; downloads: number; avgSeconds: number | null }[];
};

const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

/** `excludeCreative`: count only people outside the creative team. That view starts from when this was added, so older days are empty. */
export async function usageReport(rangeDays: number, excludeCreative = false): Promise<UsageReport> {
  const n = Math.max(1, Math.min(90, Math.round(rangeDays)));
  const empty: UsageReport = { available: usageAvailable(), days: [], totals: { sessions: 0, views: 0, downloads: 0, people: 0, searches: 0, avgSeconds: null }, pages: [], assets: [], searches: [], departments: [] };
  if (!usageAvailable()) return empty;
  const list: string[] = [];
  for (let i = n - 1; i >= 0; i--) list.push(new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10));
  const r = redisClientForFiles();
  const pipe = r.pipeline();
  for (const d of list) pipe.hgetall((excludeCreative ? outsideKey : dayKey)(d));
  const raw = (await pipe.exec()) as (Record<string, unknown> | null)[];

  const pages = new Map<string, { v: number; t: number }>();
  const assets = new Map<string, number>();
  const searches = new Map<string, { n: number; none: number }>();
  const depts = new Map<string, { people: Set<string>; s: number; v: number; t: number; dl: number }>();
  const everyone = new Set<string>();
  const out: UsageReport = { ...empty, days: [] };
  let t = 0;
  raw.forEach((h, i) => {
    const row = h ?? {};
    const people = new Set<string>();
    for (const [f, val] of Object.entries(row)) {
      const c = num(val);
      const parts = f.split("|");
      if (parts[0] === "p") { const e = pages.get(parts[1]) ?? { v: 0, t: 0 }; if (parts[2] === "v") e.v += c; else e.t += c; pages.set(parts[1], e); }
      else if (parts[0] === "a") assets.set(f.slice(2), (assets.get(f.slice(2)) ?? 0) + c);
      else if (parts[0] === "q" || parts[0] === "qz") { const q = f.slice(parts[0].length + 1); const e = searches.get(q) ?? { n: 0, none: 0 }; if (parts[0] === "q") e.n += c; else e.none += c; searches.set(q, e); }
      else if (parts[0] === "u") { people.add(parts.slice(2).join("|")); everyone.add(parts.slice(2).join("|")); const e = depts.get(parts[1]) ?? { people: new Set(), s: 0, v: 0, t: 0, dl: 0 }; e.people.add(parts.slice(2).join("|")); depts.set(parts[1], e); }
      else if (parts[0] === "d") { const e = depts.get(parts[1]) ?? { people: new Set(), s: 0, v: 0, t: 0, dl: 0 }; if (parts[2] === "s") e.s += c; else if (parts[2] === "v") e.v += c; else if (parts[2] === "t") e.t += c; else if (parts[2] === "dl") e.dl += c; depts.set(parts[1], e); }
    }
    const s = num(row.s), v = num(row.v), dl = num(row.dl);
    out.days.push({ day: list[i], sessions: s, views: v, downloads: dl, people: people.size });
    out.totals.sessions += s; out.totals.views += v; out.totals.downloads += dl; out.totals.searches += num(row.qn); t += num(row.t);
  });
  out.totals.people = everyone.size;
  out.totals.avgSeconds = out.totals.views ? Math.round(t / out.totals.views / 1000) : null;
  out.pages = [...pages].map(([path, e]) => ({ path, views: e.v, avgSeconds: e.v ? Math.round(e.t / e.v / 1000) : null })).filter((p) => p.views > 0).sort((a, b) => b.views - a.views).slice(0, 15);
  out.searches = [...searches].map(([q, e]) => ({ q, ...e })).sort((a, b) => b.n - a.n).slice(0, 15);
  out.departments = [...depts].map(([name, e]) => ({ name, people: e.people.size, sessions: e.s, views: e.v, downloads: e.dl, avgSeconds: e.v ? Math.round(e.t / e.v / 1000) : null })).sort((a, b) => b.views - a.views);
  const top = [...assets].sort((a, b) => b[1] - a[1]).slice(0, 24);
  if (top.length) {
    const names = ((await r.hmget(NAMES, ...top.map(([k]) => k))) ?? {}) as Record<string, unknown>;
    out.assets = top.map(([key, count]) => {
      const raw = names[key];
      const meta = (typeof raw === "string" ? safe(raw) : (raw as { n?: string; k?: string } | null)) ?? {};
      return { key, kind: meta.k ?? key.split(":")[0], name: meta.n ?? key.split(":").slice(1).join(":"), n: count };
    });
  }
  return out;
}
const safe = (s: string): { n?: string; k?: string } | null => { try { return JSON.parse(s); } catch { return null; } };

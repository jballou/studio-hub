// Who has the Hub open right now. Each open tab reports in every 30 seconds; someone counts as online for 90 seconds after their last report.
import { PREFIX, redisClientForFiles, storeKind } from "./doc";

export type Online = { id: string; name: string; initials: string; role: "creative" | "requester" };
const KEY = `hub:${PREFIX}presence`;
const ONLINE_MS = 90_000;
const available = () => storeKind === "Upstash Redis";

const initialsOf = (name: string) => {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? "?") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
};

type Stored = { n: string; r: "creative" | "requester"; at: number };

export async function beat(who: { id: string; name: string; role: "creative" | "requester" }): Promise<void> {
  if (!available() || !who.id) return;
  const v: Stored = { n: who.name.slice(0, 80), r: who.role, at: Date.now() };
  await redisClientForFiles().hset(KEY, { [who.id]: JSON.stringify(v) });
}

/** Everyone seen in the last 90 seconds, longest-present first. Old entries are cleared as they are noticed. */
export async function online(): Promise<Online[]> {
  if (!available()) return [];
  const r = redisClientForFiles();
  const all = (await r.hgetall<Record<string, Stored | string>>(KEY)) ?? {};
  const now = Date.now();
  const out: (Online & { at: number })[] = [];
  const stale: string[] = [];
  for (const [id, raw] of Object.entries(all)) {
    const v: Stored | null = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return null; } })() : raw;
    if (!v) { stale.push(id); continue; }
    if (now - v.at <= ONLINE_MS) out.push({ id, name: v.n, initials: initialsOf(v.n), role: v.r, at: v.at });
    else if (now - v.at > 600_000) stale.push(id);
  }
  if (stale.length) await r.hdel(KEY, ...stale).catch(() => undefined);
  return out.sort((a, b) => a.name.localeCompare(b.name)).map(({ at: _at, ...p }) => { void _at; return p; });
}

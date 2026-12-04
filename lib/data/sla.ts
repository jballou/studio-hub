import type { SlaTargets } from "@/lib/sla";
import { isJira } from "./mode";
import { switchRepo } from "./preview";

export interface SlaRepo {
  targets(): Promise<SlaTargets>;
  /** Days each ticket spent blocked. */
  blocked(keys: string[]): Promise<Record<string, number>>;
  /** When closed tickets were really finished, where that is earlier than their close date: key -> day. */
  finish(tickets: { key: string; resolved: string }[]): Promise<Record<string, string>>;
  /** The day to suggest when closing a ticket now (its last real activity), and any date already set. */
  suggestFinish(key: string): Promise<{ suggested: string | null; set: string | null }>;
  /** Record (or clear, with null) the day work was really delivered. */
  setDelivered(key: string, on: string | null): Promise<void>;
  /** Admin only on the server. */
  save(targets: SlaTargets): Promise<SlaTargets>;
}

const jiraSla: SlaRepo = {
  async targets() {
    const r = await fetch("/api/sla", { cache: "no-store" });
    return r.ok ? (await r.json()).targets : {};
  },
  async blocked(keys) {
    if (!keys.length) return {};
    const r = await fetch("/api/sla/blocked", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys }), cache: "no-store" });
    return r.ok ? (await r.json()).blocked : {};
  },
  async finish(tickets) {
    if (!tickets.length) return {};
    try {
      const r = await fetch("/api/sla/finish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tickets }), cache: "no-store" });
      const b = r.ok ? ((await r.json()).finish as Record<string, { on: string }>) : {};
      return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.on]));
    } catch { return {}; }
  },
  async suggestFinish(key) {
    try {
      const r = await fetch(`/api/sla/finish?key=${encodeURIComponent(key)}`, { cache: "no-store" });
      return r.ok ? await r.json() : { suggested: null, set: null };
    } catch { return { suggested: null, set: null }; }
  },
  async setDelivered(key, on) {
    const r = await fetch(`/api/jira/projects/${encodeURIComponent(key)}/delivered`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Couldn't save (${r.status}).`);
  },
  async save(targets) {
    const r = await fetch("/api/sla", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targets }) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(b.error ?? `Couldn't save (${r.status}).`);
    return b.targets;
  },
};

// Demo mode keeps targets in this browser.
const KEY = "sla-targets-demo-v1";
const demoSla: SlaRepo = {
  async targets() { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } },
  async blocked() { return { "MKTGCRTV-090": 2 }; },
  async finish() { return {}; },
  async suggestFinish() { return { suggested: null, set: null }; },
  async setDelivered() { /* demo: nothing to save */ },
  async save(targets) { try { localStorage.setItem(KEY, JSON.stringify(targets)); } catch { /* private window */ } return targets; },
};

export const slaRepo: SlaRepo = isJira ? switchRepo(jiraSla, demoSla) : demoSla;

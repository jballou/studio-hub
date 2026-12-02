import type { SlaTargets } from "@/lib/sla";
import { isJira } from "./mode";
import { switchRepo } from "./preview";

export interface SlaRepo {
  targets(): Promise<SlaTargets>;
  /** Days each ticket spent blocked. */
  blocked(keys: string[]): Promise<Record<string, number>>;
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
  async save(targets) { try { localStorage.setItem(KEY, JSON.stringify(targets)); } catch { /* private window */ } return targets; },
};

export const slaRepo: SlaRepo = isJira ? switchRepo(jiraSla, demoSla) : demoSla;

import { SLA_MAX, SLA_MIN, SLA_TYPES, type SlaTargets } from "@/lib/sla";
import { readDoc, updateDoc } from "./doc";
import { AdminError, audit } from "./users";
import { allBlocks } from "./blocks";

type Doc = { targets?: SlaTargets };
const clean = (raw: unknown): SlaTargets => {
  const out: SlaTargets = {};
  if (raw && typeof raw === "object") for (const t of SLA_TYPES) {
    const n = (raw as Record<string, unknown>)[t];
    if (typeof n === "number" && Number.isInteger(n) && n >= SLA_MIN && n <= SLA_MAX) out[t] = n;
  }
  return out;
};

/** Targets an admin has set. Types left out use the built-in defaults (see lib/sla.ts). */
export async function getSlaTargets(): Promise<SlaTargets> {
  try { return clean((await readDoc<Doc>("sla-targets", () => ({}))).data.targets); } catch { return {}; }
}

export async function setSlaTargets(actor: string, raw: unknown): Promise<SlaTargets> {
  if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!SLA_TYPES.includes(k as never) || typeof v !== "number" || !Number.isInteger(v) || v < SLA_MIN || v > SLA_MAX) throw new AdminError(400, `Targets are whole numbers of days from ${SLA_MIN} to ${SLA_MAX}.`);
  }
  const next = clean(raw);
  await updateDoc<Doc, SlaTargets>("sla-targets", () => ({}), () => ({ data: { targets: next }, result: next }));
  await audit({ actor, action: "sla.targets", target: "SLA targets", detail: Object.entries(next).map(([t, d]) => `${t} ${d}d`).join(", ") });
  return next;
}

/** Days each ticket spent blocked (active and cleared), so the SLA clock can pause for them. */
export async function blockedDaysFor(keys: string[]): Promise<Record<string, number>> {
  const want = new Set(keys);
  const out: Record<string, number> = {};
  for (const b of await allBlocks()) {
    if (!want.has(b.key)) continue;
    const end = b.status === "resolved" && b.resolvedAt ? Date.parse(b.resolvedAt) : Date.now();
    out[b.key] = (out[b.key] ?? 0) + Math.max(0, (end - Date.parse(b.since)) / 86_400_000);
  }
  for (const k of Object.keys(out)) out[k] = Math.round(out[k] * 10) / 10;
  return out;
}

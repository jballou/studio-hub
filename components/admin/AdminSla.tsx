"use client";

import { useEffect, useState } from "react";
import { Callout } from "@/components/ui/Tag";
import { slaRepo } from "@/lib/data/sla";
import { DEFAULT_SLA_DAYS, SLA_MAX, SLA_MIN, SLA_TYPES, type SlaTargets } from "@/lib/sla";

/** The turnaround the team agrees for each kind of request. SLA health on My Day and the team view is measured against these. */
export function AdminSla() {
  const [saved, setSaved] = useState<SlaTargets | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    slaRepo.targets().then((t) => {
      setSaved(t);
      setDraft(Object.fromEntries(SLA_TYPES.map((k) => [k, String(t[k] ?? DEFAULT_SLA_DAYS[k])])));
    }).catch(() => setError("Couldn't load the targets."));
  }, []);

  const parsed = (k: string) => { const n = Number(draft[k]); return Number.isInteger(n) && n >= SLA_MIN && n <= SLA_MAX ? n : null; };
  const valid = SLA_TYPES.every((k) => parsed(k) !== null);
  const dirty = !!saved && SLA_TYPES.some((k) => parsed(k) !== (saved[k] ?? DEFAULT_SLA_DAYS[k]));

  const save = async () => {
    setBusy(true); setError(null); setNote(null);
    try {
      const next = await slaRepo.save(Object.fromEntries(SLA_TYPES.map((k) => [k, parsed(k)!])));
      setSaved(next);
      setNote("Saved. SLA health everywhere now uses these targets.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    }
    setBusy(false);
  };

  return (
    <section className="card p-6" aria-labelledby="sla">
      <h2 id="sla" className="text-lg font-bold">SLA targets</h2>
      <p className="mb-4 mt-2 text-sm text-muted">
        How many calendar days a finished request of each type is expected to take, from its start date (or when it was submitted) to when it was resolved.
        The clock pauses while a ticket is blocked on someone else. SLA health is the share of finished tickets that came in within their target. These are targets for the process, not measures of any person.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {SLA_TYPES.map((k) => (
          <label key={k} className="block text-sm font-bold">{k}
            <span className="mt-2 flex items-center gap-2">
              <input type="number" min={SLA_MIN} max={SLA_MAX} step={1} inputMode="numeric" value={draft[k] ?? ""} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} aria-invalid={draft[k] !== "" && parsed(k) === null} className="w-20 rounded-tight border border-control bg-white px-4 py-2 text-sm font-normal" />
              <span className="text-sm font-normal text-muted">days</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Whole numbers from {SLA_MIN} to {SLA_MAX}. Starting values: {SLA_TYPES.map((k) => `${k} ${DEFAULT_SLA_DAYS[k]}`).join(", ")}.</p>
      {error && <div className="mt-4"><Callout tone="bad" icon="alert">{error}</Callout></div>}
      {note && <div className="mt-4"><Callout tone="ok" icon="check">{note}</Callout></div>}
      <div className="mt-4"><button onClick={save} disabled={!dirty || !valid || busy} className="btn btn-md btn-primary">{busy ? "Saving…" : "Save targets"}</button></div>
    </section>
  );
}

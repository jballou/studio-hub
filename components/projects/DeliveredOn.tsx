"use client";

import { useEffect, useState } from "react";
import { slaRepo } from "@/lib/data/sla";
import type { Project } from "@/lib/types";

const pretty = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/**
 * For a closed ticket: the day the work was really delivered, which can be earlier than the day someone closed it.
 * Turnaround and SLA health are measured to this day. The creative team can set or clear it.
 */
export function DeliveredOn({ project }: { project: Project }) {
  const [set, setSet] = useState<string | null | undefined>(undefined);
  const [suggested, setSuggested] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closed = project.resolvedAt?.slice(0, 10) ?? "";

  useEffect(() => {
    let live = true;
    slaRepo.suggestFinish(project.jiraKey).then((r) => { if (live) { setSet(r.set); setSuggested(r.suggested); } });
    return () => { live = false; };
  }, [project.jiraKey]);

  if (set === undefined) return null;
  const save = async (on: string | null) => {
    setBusy(true); setError(null);
    try { await slaRepo.setDelivered(project.jiraKey, on); setSet(on); setEditing(false); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't save it."); }
    setBusy(false);
  };
  const shown = set ?? (suggested && suggested < closed ? suggested : null);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      {editing ? (
        <>
          <label className="font-bold" htmlFor="delivered-on">Delivered on</label>
          <input id="delivered-on" type="date" value={value} max={new Date().toLocaleDateString("en-CA")} onChange={(e) => setValue(e.target.value)} className="rounded-tight border border-control bg-white px-2 py-2 text-sm" />
          <button disabled={busy || !value} onClick={() => save(value)} className="btn btn-md btn-primary">{busy ? "Saving…" : "Save"}</button>
          <button disabled={busy} onClick={() => setEditing(false)} className="btn btn-md btn-secondary">Cancel</button>
        </>
      ) : (
        <>
          <span className="text-muted">
            {shown ? <>Delivered <b className="text-ink">{pretty(shown)}</b>{set ? "" : " (from the last activity on the ticket)"}{closed && shown < closed ? `, closed ${pretty(closed)}` : ""}.</> : <>Closed {closed ? pretty(closed) : ""}. Turnaround runs to the close date.</>}
          </span>
          <button onClick={() => { setValue(shown ?? closed); setEditing(true); }} className="font-medium text-brand hover:underline">{set ? "Change" : "Set delivered date"}</button>
          {set && <button disabled={busy} onClick={() => save(null)} className="font-medium text-brand hover:underline">Clear</button>}
        </>
      )}
      {error && <span className="text-bad-fg">{error}</span>}
    </div>
  );
}

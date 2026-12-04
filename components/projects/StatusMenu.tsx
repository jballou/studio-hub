"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Callout, StatusTag } from "@/components/ui/Tag";
import { blocksRepo, projectsRepo } from "@/lib/data";
import { slaRepo } from "@/lib/data/sla";
import { celebrate, isDeliveredStatus } from "@/lib/celebrate";
import type { TargetStatus } from "@/lib/data/blocks";
import type { Project } from "@/lib/types";

/**
 * The ticket's status as a menu. Choosing one moves the ticket in Jira. Only the creative team gets the menu;
 * everyone else sees the plain tag. "Blocked" is left out on purpose: it needs a person named (Mark as blocked).
 */
export function StatusMenu({ project, canChange, onChanged }: { project: Project; canChange: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<TargetStatus[] | null>(null);
  const [pending, setPending] = useState<TargetStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const today = new Date().toLocaleDateString("en-CA");
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const blocked = project.flag === "blocked";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  // Closing a ticket asks when the work was really finished, suggesting the last real activity found on it.
  useEffect(() => {
    if (!pending) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the date each time the confirm step opens
    setFinished(new Date().toLocaleDateString("en-CA")); setHint(null);
    slaRepo.suggestFinish(project.jiraKey).then((r) => { if (live && r.suggested) { setFinished(r.suggested); setHint(r.suggested); } });
    return () => { live = false; };
  }, [pending, project.jiraKey]);

  if (!canChange) return <StatusTag project={project} />;

  const toggle = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true);
    setError(null);
    setOptions(null);
    try { setOptions(await blocksRepo.statuses(project.jiraKey)); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't load the statuses from Jira."); }
  };

  const apply = async (s: TargetStatus) => {
    setBusy(true);
    setError(null);
    try {
      await projectsRepo.moveTo(project.jiraKey, s.name);
      if (s.category === "done" && finished && finished < today) { try { await slaRepo.setDelivered(project.jiraKey, finished); } catch { /* the close went through; the date can be set on the ticket */ } }
      if (isDeliveredStatus(s.name)) celebrate();
      setPending(null);
      setOpen(false);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't change the status.");
    }
    setBusy(false);
  };

  const choose = (s: TargetStatus) => (s.category === "done" ? setPending(s) : void apply(s));
  const group = (title: string, items: TargetStatus[]) => items.length > 0 && (
    <li role="none">
      <p className="px-4 pb-2 pt-2 text-muted eyebrow">{title}</p>
      <ul role="none">
        {items.map((s) => (
          <li key={s.name} role="none"><button role="menuitem" disabled={busy} onClick={() => choose(s)} className="block w-full px-4 py-2 text-left text-sm hover:bg-n-150 disabled:opacity-50">{s.name}</button></li>
        ))}
      </ul>
    </li>
  );

  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Status: ${project.statusName ?? project.stage}. Change status`}
        title={blocked ? "Blocked. Use “Mark as unblocked” to move it on." : "Change status (updates Jira)"}
        className="flex items-center gap-2 rounded-round hover:opacity-80"
      >
        <StatusTag project={project} />
        <Icon name="chevronDown" size={14} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 w-64 rounded-loose border border-line bg-white py-2 shadow-lg">
          {blocked ? (
            <p className="px-4 py-2 text-sm text-muted">This ticket is blocked. Use “Mark as unblocked” to choose its next status.</p>
          ) : pending ? (
            <div className="p-4">
              <p className="text-sm font-medium">Move to {pending.name}?</p>
              <p className="mt-2 text-xs text-muted">This closes the ticket in Jira.</p>
              <label className="mb-4 mt-4 block text-xs font-bold">When did you finish?
                <input type="date" max={today} value={finished} onChange={(e) => setFinished(e.target.value)} className="mt-2 block w-full rounded-tight border border-control bg-white px-2 py-2 text-sm font-normal" />
                <span className="mt-2 block font-normal text-muted">{hint && hint < today ? `Last activity on this ticket was ${hint}. Change it if the work was done another day.` : "Turnaround is measured to this day, not to when the ticket is closed."}</span>
              </label>
              <div className="flex gap-2">
                <button autoFocus disabled={busy} onClick={() => apply(pending)} className="btn btn-md btn-primary">{busy ? "Moving…" : `Move to ${pending.name}`}</button>
                <button onClick={() => setPending(null)} className="btn btn-md btn-secondary">Back</button>
              </div>
            </div>
          ) : options === null && !error ? (
            <p className="px-4 py-2 text-sm text-muted">Loading from Jira…</p>
          ) : (
            <ul role="menu" aria-label="Move to status">
              {options && group("Keep working", options.filter((s) => s.category !== "done"))}
              {options && group("Close it out", options.filter((s) => s.category === "done"))}
              {options && options.length === 0 && <li className="px-4 py-2 text-sm text-muted">Jira doesn&apos;t offer another status right now.</li>}
            </ul>
          )}
          {error && <div className="p-2"><Callout tone="bad" icon="alert">{error}</Callout></div>}
        </div>
      )}
    </div>
  );
}

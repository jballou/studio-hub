"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Tag } from "@/components/ui/Tag";
import { draftsRepo, draftHref, type Draft } from "@/lib/data/drafts";
import { relativeTime } from "@/lib/myday/plan";

const KIND: Record<string, string> = { "illustration-request-draft-v1": "Illustration request" };

/** Briefs someone started and saved without sending. Resume opens the form with the answers filled in. */
export function Drafts() {
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const load = useCallback(() => { draftsRepo.list().then((d) => { setDrafts(d); setError(""); }).catch((e: Error) => { setDrafts((v) => v ?? []); setError(e.message); }); }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    load();
    window.addEventListener("drafts-changed", load);
    return () => window.removeEventListener("drafts-changed", load);
  }, [load]);

  if (!drafts || (drafts.length === 0 && !error)) return null;
  const remove = async (d: Draft) => {
    if (!window.confirm(`Delete the draft "${d.title}"? This can't be undone.`)) return;
    try { await draftsRepo.remove(d.id); } catch (e) { setError(e instanceof Error ? e.message : "Couldn't delete that draft."); }
  };
  return (
    <section className="mt-6" aria-labelledby="drafts-h">
      <h2 id="drafts-h" className="mb-2 flex items-center gap-2 text-lg font-bold">Drafts <span className="text-sm font-normal text-muted">{drafts.length}</span></h2>
      {error && <p role="alert" className="mb-2 text-sm text-bad-fg">{error}</p>}
      <ul className="card divide-y divide-line overflow-hidden">
        {drafts.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-tight bg-n-150 text-n-800"><Icon name="pencil" size={16} /></span>
            <div className="min-w-0 flex-[1_1_14rem]">
              <p className="truncate font-medium">{d.title}</p>
              <p className="text-xs text-muted">{KIND[d.kind] ?? "Brief"} · Saved {now ? relativeTime(d.updatedAt, now) : ""}</p>
            </div>
            <Tag tone="neutral" icon="pencil">Not sent yet</Tag>
            <div className="ml-auto flex shrink-0 gap-2">
              <Link href={draftHref(d)} className="btn btn-sm btn-primary">Resume</Link>
              <button onClick={() => remove(d)} className="btn btn-sm btn-secondary" aria-label={`Delete the draft ${d.title}`}><Icon name="trash" size={14} />Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

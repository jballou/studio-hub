"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Callout } from "@/components/ui/Tag";
import { Logo } from "@/components/ui/Logo";
import { flowRepo, projectsRepo } from "@/lib/data";
import { draftsRepo } from "@/lib/data/drafts";
import { display, interpolate, walk, type AnswerValue, type Answers, type Flow, type QNode } from "@/lib/brief/flow";
import { toSubmission } from "@/lib/brief/submit";
import { NO_KR_LABEL } from "@/lib/okr/label";
import { useMe } from "@/hooks/useMe";
import { useOkr } from "@/hooks/useOkr";
import { KrPicker, NO_KR } from "./KrPicker";
import { QuestionInput } from "./QuestionInput";
import { PageTitle } from "@/components/PageTitle";

const DRAFT_KEY = "brief-wizard-draft-v1";

function Assistant({ children }: { children: React.ReactNode }) {
  return (
    <div className="rise flex items-start gap-4">
      <Logo size={32} className="mt-0" />
      <div className="min-w-0 max-w-[85%] rounded-tight rounded-tl-tight border border-line bg-white px-4 py-4">{children}</div>
    </div>
  );
}

/**
 * Asks for a brief one question at a time. The questions come from the flow (editable in Admin), so each request
 * type gets its own questions. In preview mode (used by the editor) nothing is saved or sent.
 */
export function BriefWizard({ flow: flowProp, preview = false, parentKey, heading = "New brief", draftKey = DRAFT_KEY, before, doneNote }: {
  flow?: Flow; preview?: boolean;
  /** Create the ticket under this Epic. */
  parentKey?: string;
  heading?: string;
  /** Where the draft is kept, so different kinds of request don't pick up each other's answers. */
  draftKey?: string;
  /** Shown above the questions. */
  before?: React.ReactNode;
  /** Shown after the ticket is created. */
  doneNote?: React.ReactNode;
}) {
  const [loaded, setLoaded] = useState<Flow | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [kr, setKr] = useState("");
  const okr = useOkr();
  // Creatives must choose (they know the goals). Requesters may skip; the creative team tags those later.
  const krRequired = useMe()?.role === "creative";
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  // A brief saved without sending ("Save draft"). Opened again from My briefs with ?draft=<id>.
  const draftParam = useSearchParams().get("draft");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const flow = flowProp ?? loaded;

  useEffect(() => {
    if (flowProp) return;
    let live = true;
    flowRepo.get().then((s) => { if (live) setLoaded(s.flow); }).catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [flowProp]);

  // Pick up a saved draft (not in preview), so closing the tab doesn't lose the answers.
  useEffect(() => {
    if (preview || draftParam) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const saved = JSON.parse(raw) as Answers;
        if (Object.keys(saved).length) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setAnswers(saved);
          setResumed(true);
        }
      }
    } catch { /* ignore a bad draft */ }
  }, [preview, draftKey, draftParam]);
  useEffect(() => {
    if (preview || !draftParam) return;
    let live = true;
    draftsRepo.get(draftParam).then((d) => {
      if (!live) return;
      if (!d) { setError("That draft isn't there any more. It may have been sent or deleted."); return; }
      setAnswers(d.answers as Answers);
      setDraftId(d.id);
      setSaved("saved");
    }).catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [preview, draftParam]);
  useEffect(() => {
    if (preview || created) return;
    try { localStorage.setItem(draftKey, JSON.stringify(answers)); } catch { /* storage unavailable */ }
  }, [answers, preview, created, draftKey]);

  const lastSaved = useRef("");
  const saveDraftNow = async (a: Answers = answers) => {
    setSaved("saving");
    try {
      const title = typeof a.title === "string" && a.title.trim() ? a.title.trim() : "Untitled brief";
      const d = await draftsRepo.save({ id: draftId ?? undefined, kind: draftKey, title, answers: a as Record<string, unknown> });
      lastSaved.current = JSON.stringify(a);
      setDraftId(d.id);
      setSaved("saved");
    } catch (e) {
      setSaved("error");
      setError(e instanceof Error ? e.message : "Couldn't save the draft.");
    }
  };
  // Once a draft exists, later changes are saved on their own a moment after you stop typing.
  useEffect(() => {
    if (preview || created || !draftId) return;
    const json = JSON.stringify(answers);
    if (!lastSaved.current) { lastSaved.current = json; return; }
    if (json === lastSaved.current) return;
    const t = setTimeout(() => { void saveDraftNow(answers); }, 1200);
    return () => clearTimeout(t);
  }, [answers, draftId]); // eslint-disable-line react-hooks/exhaustive-deps

  const w = useMemo(() => (flow ? walk(flow, answers) : null), [flow, answers]);
  const answeredCount = w?.path.length ?? 0;
  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [answeredCount, editing, created]);

  if (!flow || !w) return <p className="p-8 text-sm text-muted">{error ?? "Loading…"}</p>;

  const answer = (node: QNode, v: AnswerValue) => { setAnswers((a) => ({ ...a, [node.field]: v })); setEditing(null); setError(null); };
  const startOver = () => { if (draftId) { void draftsRepo.remove(draftId).catch(() => {}); setDraftId(null); setSaved("idle"); lastSaved.current = ""; } setAnswers({}); setEditing(null); setResumed(false); setError(null); try { localStorage.removeItem(draftKey); } catch { /* ignore */ } };
  const q = (n: QNode) => interpolate(n.prompt, flow, answers);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const base = { ...toSubmission(flow, answers), ...(parentKey ? { parentKey } : {}) };
      const krLabel = kr === NO_KR ? NO_KR_LABEL : kr;
      const res = await projectsRepo.createBrief(krLabel ? { ...base, labels: [...(base.labels ?? []), krLabel] } : base, "u-riley");
      try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
      if (draftId) await draftsRepo.remove(draftId).catch(() => {});
      setCreated(res.jiraKey);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create the ticket.");
    }
    setBusy(false);
  };

  if (created) {
    return (
      <main className="page [&>*:not(.fixed)]:max-w-2xl">
        <h1 className="mb-2 text-2xl font-bold">Brief submitted</h1>
        <p className="mb-4">Created <Link href={`/projects/${created}`} className="rounded-tight bg-line px-2 py-0 font-mono text-sm text-brand hover:underline">{created}</Link>. It&apos;s in <Link href="/briefs" className="text-brand underline">My briefs</Link>, where you can follow it.</p>
        {doneNote && <div className="mb-4 text-sm text-muted">{doneNote}</div>}
        <div className="flex gap-2">
          <Link href="/briefs" className="btn btn-md btn-primary">See it in My briefs</Link>
          <Link href={`/projects/${created}`} className="btn btn-md btn-secondary">Open project</Link>
          <button onClick={startOver} className="btn btn-md btn-secondary">Start another</button>
        </div>
      </main>
    );
  }

  const sub = w.current === null ? toSubmission(flow, answers) : null;

  return (
    <main className={`page [&>*:not(.fixed)]:max-w-2xl ${preview ? "!py-4" : ""}`}>
      {!preview && (
        <div className="mb-6 flex items-center gap-4">
          <PageTitle>{heading}</PageTitle>
          {answeredCount > 0 && (
            <div className="ml-auto flex items-center gap-4">
              <span role="status" className="text-xs text-muted">{saved === "saving" ? "Saving…" : saved === "saved" ? "Draft saved" : ""}</span>
              <button onClick={() => void saveDraftNow()} disabled={saved === "saving"} className="btn btn-sm btn-secondary">Save draft</button>
              <button onClick={startOver} className="text-sm font-medium text-muted hover:underline">Start over</button>
            </div>
          )}
        </div>
      )}
      {before && !preview && <div className="mb-6">{before}</div>}
      {resumed && !preview && answeredCount > 0 && <div className="mb-4"><Callout tone="info" icon="check">Picked up where you left off. Your answers are saved on this device. Use Save draft to keep them in My briefs.</Callout></div>}

      <div className="space-y-4" aria-live="polite">
        {w.path.map((n) => (
          <div key={n.id} className="space-y-2">
            <Assistant><p className="text-sm">{q(n)}</p></Assistant>
            {editing === n.id ? (
              <div className="ml-12"><QuestionInput node={n} initial={answers[n.field]} submitLabel="Save" onSubmit={(v) => answer(n, v)} onCancel={() => setEditing(null)} /></div>
            ) : (
              <div className="rise flex justify-end gap-2">
                <button onClick={() => setEditing(n.id)} className="self-center text-xs font-medium text-muted hover:underline" aria-label={`Edit your answer to: ${q(n)}`}>Edit</button>
                <p className="max-w-[80%] whitespace-pre-wrap break-words rounded-tight rounded-tr-tight bg-brand px-4 py-2 text-sm text-n-50">
                  {display(n, answers[n.field]) || <span className="opacity-80">Skipped</span>}
                </p>
              </div>
            )}
          </div>
        ))}

        {w.current && (
          <div className="space-y-4">
            <Assistant>
              <p className="text-sm">{q(w.current)}</p>
              {w.current.help && <p className="mt-2 text-sm text-muted">{interpolate(w.current.help, flow, answers)}</p>}
            </Assistant>
            <div className="rise ml-12"><QuestionInput key={w.current.id} node={w.current} onSubmit={(v) => answer(w.current!, v)} /></div>
          </div>
        )}

        {sub && (
          <div className="space-y-4">
            <Assistant><p className="text-sm">That&apos;s everything I need. Here&apos;s what I&apos;ll send. Look right?</p></Assistant>
            <section className="rise ml-12 rounded-loose border border-line bg-white p-6" aria-label="Brief summary">
              <p className="text-muted eyebrow">{sub.typeLabel}</p>
              <h2 className="mb-4 text-xl font-bold">{sub.title}</h2>
              <dl className="space-y-4 text-sm">
                {sub.deadline && <div><dt className="font-bold">Needed by</dt><dd>{sub.deadline}</dd></div>}
                {sub.stakeholders.length > 0 && <div><dt className="font-bold">Keeping in the loop</dt><dd>{sub.stakeholders.map((p) => p.name).join(", ")}</dd></div>}
                {sub.sections.map((s) => <div key={s.label}><dt className="font-bold">{s.label}</dt><dd className="whitespace-pre-wrap">{s.value}</dd></div>)}
              </dl>
              {okr.krs.length > 0 && <div className="mt-6"><KrPicker krs={okr.krs} value={kr} onChange={setKr} optional={!krRequired} sample={okr.sample} /></div>}
              {error && <div className="mt-4"><Callout tone="bad" icon="alert">{error}</Callout></div>}
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {preview ? (
                  <p className="text-sm text-muted">Preview only. Nothing is sent from here.</p>
                ) : (
                  <button onClick={submit} disabled={busy || (krRequired && okr.krs.length > 0 && !kr)} className="btn btn-md btn-primary">{busy ? "Submitting…" : "Submit brief"}</button>
                )}
                <span className="text-xs text-muted">Click any answer above to change it.</span>
              </div>
            </section>
          </div>
        )}
      </div>
      <div ref={end} className="h-6" />
    </main>
  );
}

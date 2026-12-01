"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { IssueIcon } from "@/components/ui/IssueIcon";
import { Callout, StatusTag, Tag } from "@/components/ui/Tag";
import { Logo } from "@/components/ui/Logo";
import { StaleNotice } from "@/components/ui/StaleNotice";
import { isJira, projectsRepo, repo } from "@/lib/data";
import { useMe } from "@/hooks/useMe";
import { BRIEF_STEPS, excerpt, isWontDo, matchesFilter, needsInput, sortBriefs, stepIndex, summarize, type BriefFilter } from "@/lib/briefs";
import { draftsRepo, type Draft } from "@/lib/data/drafts";
import { daysBetween, localDay } from "@/lib/myday/plan";
import { pastDueDays, pastDueWords } from "@/lib/pastdue";
import type { Project, User } from "@/lib/types";
import { PageTitle } from "@/components/PageTitle";
import { Drafts } from "./Drafts";

const JIRA_BASE = "https://surveymonkey.atlassian.net";
type View = "grid" | "list";
const VIEW_KEY = "my-briefs-view-v1";
const VIEWS: { id: View; label: string; icon: IconName }[] = [{ id: "grid", label: "Grid view", icon: "layoutGrid" }, { id: "list", label: "List view", icon: "list" }];

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function Stepper({ p }: { p: Project }) {
  const at = stepIndex(p);
  return (
    <ol className="flex items-center" aria-label={`Progress: step ${at + 1} of ${BRIEF_STEPS.length}, ${BRIEF_STEPS[at]}`}>
      {BRIEF_STEPS.map((s, i) => (
        <li key={s} className="flex flex-1 items-center last:flex-none" aria-current={i === at ? "step" : undefined}>
          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-round border-2 text-xs font-bold ${i < at || p.group === "closed" ? "border-brand bg-brand text-n-50" : i === at ? "border-brand bg-white text-brand" : "border-n-200 bg-white text-n-650"}`} title={s}>
            {i < at || p.group === "closed" ? <Icon name="check" size={11} /> : i + 1}
          </span>
          {i < BRIEF_STEPS.length - 1 && <span className={`h-0.5 flex-1 ${i < at ? "bg-brand" : "bg-n-200"}`} />}
        </li>
      ))}
    </ol>
  );
}

function BriefCard({ p, today, people }: { p: Project; today: string; people: Map<string, string> }) {
  const late = pastDueDays(p, today);
  const left = p.deadline && p.group !== "closed" && late === null ? daysBetween(today, p.deadline) : null;
  const input = needsInput(p);
  const who = p.collaboratorNames?.[0] ?? people.get(p.collaboratorIds[0] ?? "");
  const text = excerpt(p);
  return (
    <li className={`group relative flex flex-col rounded-loose border bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${input ? "border-warn-line" : late !== null ? "border-bad-line" : "border-line"}`}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <IssueIcon level={p.issueType?.level ?? 0} typeName={p.issueType?.name} size={18} />
        <span className="text-xs font-medium text-muted">{p.issueType?.name ?? p.type}</span>
        <span className="ml-auto flex items-center gap-2">
          {p.viaHub ? <Tag tone="ok" icon="check">Made in the Hub</Tag> : <Tag tone="neutral" icon="ticket">From Jira</Tag>}
        </span>
      </div>

      <h2 className="text-lg font-bold">
        <Link href={`/projects/${p.jiraKey}`} className="after:absolute after:inset-0 after:content-[''] hover:underline">{p.title}</Link>
      </h2>
      <p className="mt-0 font-mono text-xs text-muted">{p.jiraKey}</p>
      {text && <p className="mt-2 line-clamp-2 text-sm text-n-800">{text}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {isWontDo(p) ? <Tag tone="neutral" icon="block">Won&apos;t do</Tag> : <StatusTag project={p} />}
        {input && <Tag tone="warn" icon="alert">{p.flag === "needs-info" ? "More info needed" : "Your feedback is needed"}</Tag>}
        {late !== null && <Tag tone="bad" icon="alert">Past due · {pastDueWords(late)}</Tag>}
        {p.flag === "blocked" && <Tag tone="bad" icon="block">Blocked</Tag>}
      </div>

      {isWontDo(p) ? (
        <p className="mt-4 rounded-tight bg-n-150 px-4 py-2 text-sm text-muted">The creative team closed this without doing it{p.resolution ? ` (${p.resolution})` : ""}. Open it to see why.</p>
      ) : (
        <>
          <div className="mt-4"><Stepper p={p} /></div>
          <div className="mt-2 flex justify-between text-xs text-muted"><span>{BRIEF_STEPS[0]}</span><span>{BRIEF_STEPS[BRIEF_STEPS.length - 1]}</span></div>
        </>
      )}

      <div className="mt-4 flex items-center gap-4 border-t border-line pt-4 text-sm">
        {who ? (
          <span className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-round bg-n-150 text-xs font-bold" aria-hidden>{who.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
            <span className="truncate text-muted">With <b className="font-bold text-ink">{who}</b></span>
          </span>
        ) : <span className="text-muted">Waiting to be picked up</span>}
        <span className="ml-auto flex shrink-0 items-center gap-2 text-xs">
          <Icon name="calendar" size={13} />
          {p.group === "closed" ? <span className="text-muted">{p.resolvedAt ? `Finished ${dayLabel(p.resolvedAt)}` : "Finished"}</span>
            : late !== null ? <span className="font-bold text-bad-fg">Was due {dayLabel(p.deadline)}</span>
            : left !== null ? <span className={left <= 2 ? "font-bold text-warn-fg" : "text-muted"}>{left === 0 ? "Due today" : left === 1 ? "Due tomorrow" : `Due ${dayLabel(p.deadline)} · ${left} days`}</span>
            : <span className="text-muted">No deadline</span>}
        </span>
      </div>

      {isJira && <a href={`${JIRA_BASE}/browse/${p.jiraKey}`} target="_blank" rel="noopener noreferrer" className="relative z-10 mt-2 self-start text-xs font-medium text-brand hover:underline">Open in Jira<span className="sr-only"> ({p.jiraKey})</span></a>}
    </li>
  );
}

/** One brief as a row: for scanning many at once. */
function BriefRow({ p, today }: { p: Project; today: string }) {
  const late = pastDueDays(p, today);
  const input = needsInput(p);
  const who = p.collaboratorNames?.[0];
  return (
    <li>
      <Link href={`/projects/${p.jiraKey}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 hover:bg-n-100 focus-visible:-outline-offset-2">
        <span className="shrink-0"><IssueIcon level={p.issueType?.level ?? 0} typeName={p.issueType?.name} size={18} /></span>
        <div className="min-w-0 flex-[1_1_16rem]">
          <p className="truncate font-medium">{p.title}</p>
          <p className="truncate text-xs text-muted"><span className="font-mono">{p.jiraKey}</span>{who ? ` · With ${who}` : " · Waiting to be picked up"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isWontDo(p) ? <Tag tone="neutral" icon="block">Won&apos;t do</Tag> : <StatusTag project={p} />}
          {input && <Tag tone="warn" icon="alert">{p.flag === "needs-info" ? "More info needed" : "Feedback needed"}</Tag>}
          {late !== null && <Tag tone="bad" icon="alert">Past due · {pastDueWords(late)}</Tag>}
        </div>
        <span className="w-36 shrink-0 text-right text-xs text-muted">{p.group === "closed" ? (p.resolvedAt ? `Finished ${dayLabel(p.resolvedAt)}` : "Finished") : p.deadline ? `Due ${dayLabel(p.deadline)}` : "No deadline"}</span>
      </Link>
    </li>
  );
}

/** A requester's home: every brief they sent, from the Hub's wizard or straight in Jira, plus the ones they saved and haven't sent. */
export function MyBriefs() {
  const me = useMe();
  const [briefs, setBriefs] = useState<Project[] | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<BriefFilter>("all");
  const [view, setView] = useState<View>("grid");
  const [today, setToday] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [users, setUsers] = useState<User[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setToday(localDay());
    setNow(Date.now());
    try { const v = localStorage.getItem(VIEW_KEY); if (v === "grid" || v === "list") setView(v); } catch { /* storage unavailable */ }
    /* eslint-enable react-hooks/set-state-in-effect */
    if (!isJira) repo.listUsers().then(setUsers);
  }, []);
  const pick = (v: View) => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage unavailable */ } };

  useEffect(() => {
    if (!me) return;
    let live = true;
    projectsRepo.myBriefs(me.id).then((b) => { if (live) { setBriefs(b); setError(null); } }).catch((e: Error) => { if (live) { setBriefs([]); setError(e.message); } });
    return () => { live = false; };
  }, [me, tick]);

  useEffect(() => {
    const load = () => { draftsRepo.list().then(setDrafts).catch(() => {}); };
    load();
    window.addEventListener("drafts-changed", load);
    return () => window.removeEventListener("drafts-changed", load);
  }, []);

  const people = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  const counts = useMemo(() => summarize(briefs ?? []), [briefs]);
  const shown = useMemo(() => (today && briefs ? sortBriefs(briefs.filter((p) => matchesFilter(p, filter)), today) : []), [briefs, filter, today]);
  const first = me?.name.split(" ")[0];

  const tabs: { id: BriefFilter; label: string; n: number; icon: IconName; warn?: boolean }[] = [
    { id: "drafts", label: "Drafts", n: drafts.length, icon: "pencil" },
    { id: "active", label: "In progress", n: counts.active, icon: "progress" },
    { id: "input", label: "Needs your input", n: counts.input, icon: "alert", warn: true },
    { id: "completed", label: "Completed", n: counts.completed, icon: "check" },
    { id: "wontdo", label: "Won't do", n: counts.wontdo, icon: "block" },
  ];
  const nothing = briefs !== null && briefs.length === 0 && drafts.length === 0 && !error;

  return (
    <main className="page">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <PageTitle>{first ? `${first}'s briefs` : "My briefs"}</PageTitle>
          <p className="text-sm text-muted">The requests you&apos;ve made to the creative team, and where each one stands. Everything you&apos;re on or copied on is under Projects.</p>
        </div>
      </div>

      <div className="mt-4"><StaleNotice /></div>
      {error && (
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1"><Callout tone="bad" icon="alert">Couldn&apos;t load your briefs: {error}</Callout></div>
          <button onClick={() => setTick((t) => t + 1)} className="btn btn-md btn-secondary">Try again</button>
        </div>
      )}

      {briefs === null ? <p className="mt-6 text-sm text-muted">Loading your briefs…</p> : nothing ? (
        <section className="mt-6 rounded-loose border border-dashed border-control bg-white/70 p-12 text-center">
          <Logo size={64} className="mx-auto mb-4 shadow-md" />
          <h2 className="text-xl font-bold">No briefs yet</h2>
          <p className="mx-auto mb-6 mt-2 max-w-md text-sm text-muted">Start a brief and answer a few questions. Not ready to send? Save it as a draft and finish later. The creative team picks it up once you submit, and you can follow it here. Briefs you create in Jira show up here too.</p>
          <Link href="/projects/new" className="btn btn-md btn-secondary"><Icon name="plus" size={16} /> Start a brief</Link>
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="Brief status" className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={filter === t.id} onClick={() => setFilter(filter === t.id ? "all" : t.id)} className={`rounded-loose border bg-white p-4 text-left hover:border-brand ${filter === t.id ? "border-brand ring-2 ring-brand-soft" : "border-line"}`}>
                <div className="flex items-center gap-2 text-sm font-bold"><Icon name={t.icon} size={14} />{t.label}</div>
                <div className={`mt-2 text-3xl font-bold tabular-nums ${t.warn && t.n > 0 ? "text-warn-fg" : ""}`}>{t.n}</div>
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <h2 className="text-lg font-bold">{filter === "all" ? "All briefs" : tabs.find((t) => t.id === filter)?.label}</h2>
            {filter !== "all" && <button onClick={() => setFilter("all")} className="btn btn-sm btn-ghost text-muted"><Icon name="x" size={14} /> Show all</button>}
            {filter !== "drafts" && (
              <div role="radiogroup" aria-label="View" className="ml-auto flex h-12 items-center gap-2 rounded-tight border border-control bg-white px-2">
                {VIEWS.map((v) => (
                  <button key={v.id} role="radio" aria-checked={view === v.id} aria-label={v.label} title={v.label} onClick={() => pick(v.id)}
                    className={`flex h-8 w-8 items-center justify-center rounded-tight ${view === v.id ? "bg-brand-soft text-brand" : "text-n-800 hover:bg-n-150"}`}>
                    <Icon name={v.icon} size={16} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {(filter === "all" || filter === "drafts") && (drafts.length > 0 || filter === "drafts") && (
            <section className="mt-4" aria-label="Drafts">
              {filter === "all" && <h3 className="mb-2 text-sm font-bold text-muted">Drafts <span className="font-normal">{drafts.length}</span></h3>}
              {drafts.length === 0 ? (
                <p className="rounded-loose border border-dashed border-control p-8 text-center text-sm text-muted">No drafts. While you answer a brief, choose Save draft to keep it here without sending it.</p>
              ) : <Drafts drafts={drafts} now={now} />}
            </section>
          )}

          {filter !== "drafts" && (shown.length === 0 ? (
            <p className="mt-4 rounded-loose border border-dashed border-control p-8 text-center text-sm text-muted">Nothing here right now.</p>
          ) : view === "grid" ? (
            <ul className="mt-4 grid gap-4 grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]">
              {shown.map((p) => <BriefCard key={p.jiraKey} p={p} today={today!} people={people} />)}
            </ul>
          ) : (
            <ul className="card mt-4 divide-y divide-line overflow-hidden">
              {shown.map((p) => <BriefRow key={p.jiraKey} p={p} today={today!} />)}
            </ul>
          ))}
        </>
      )}
    </main>
  );
}

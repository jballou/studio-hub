"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { blocksRepo, notificationsRepo, projectsRepo } from "@/lib/data";
import { Callout, StatusTag, Tag } from "@/components/ui/Tag";
import { Icon } from "@/components/ui/Icon";
import { DatePicker } from "@/components/ui/DatePicker";
import { FilterOption, FilterPill } from "@/components/ui/FilterPill";
import { StaleNotice } from "@/components/ui/StaleNotice";
import { LogoLoader } from "@/components/ui/LogoLoader";
import { PageTitle } from "@/components/PageTitle";
import { CalendarMode } from "./ProjectsView";
import { useMe } from "@/hooks/useMe";
import { localDay } from "@/lib/myday/plan";
import { relativeTime } from "@/lib/myday/plan";
import type { Project, ProjectGroup } from "@/lib/types";

const CLOSED_LIMIT = 100;
const GROUPS: { id: ProjectGroup; label: string }[] = [{ id: "open", label: "Open" }, { id: "ideas", label: "Ideas" }, { id: "closed", label: "Closed" }];
const shortDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const dayDiff = (iso: string, today: string) => Math.round((Date.parse(`${iso}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86_400_000);
const plus = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return localDay(d); };
const PRESETS: { label: string; at: (t: string) => string }[] = [{ label: "Today", at: (t) => t }, { label: "In 7 days", at: (t) => plus(t, 7) }, { label: "In 30 days", at: (t) => plus(t, 30) }];

/** "Due in 3 days" while it's open, the finish date once it's closed. Overdue is said in words, not just red. */
function dueText(p: Project, today: string): { text: string; late: boolean } {
  if (p.group === "closed") { const d = p.resolvedAt ?? p.deadline; return { text: d ? shortDate(d) : "Closed", late: false }; }
  if (!p.deadline || !today) return { text: "No due date", late: false };
  const n = dayDiff(p.deadline, today);
  if (n < 0) return { text: `Overdue by ${-n} ${n === -1 ? "day" : "days"}`, late: true };
  if (n === 0) return { text: "Due today", late: false };
  if (n === 1) return { text: "Due tomorrow", late: false };
  if (n <= 14) return { text: `Due in ${n} days`, late: false };
  return { text: `Due ${shortDate(p.deadline)}`, late: false };
}

type Unread = { from: string; at: string; count: number };

function Row({ p, today, now, unread, action, copied }: { p: Project; today: string; now: number; unread?: Unread; action: boolean; /** the person didn't submit it; they were copied on it */ copied: boolean }) {
  const due = dueText(p, today);
  return (
    <li>
      <Link href={`/projects/${p.jiraKey}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 p-4 hover:bg-n-100 focus-visible:-outline-offset-2 @5xl:grid-cols-[minmax(0,1fr)_12rem_12rem_14rem]">
        <div className="min-w-0">
          <p className="truncate font-medium">{p.title}</p>
          <p className="truncate text-xs text-muted">{p.jiraKey} · {p.issueType && p.issueType.level !== 0 ? p.issueType.name : p.type}</p>
        </div>
        <div className="col-start-2 row-start-1 flex flex-wrap items-center justify-end gap-2 @5xl:col-start-3 @5xl:justify-start">
          <StatusTag project={p} />
          {action && <Tag tone="warn" icon="alert">Action required</Tag>}
          {copied && <Tag tone="neutral" icon="at" title="You were copied on this project">Copied on</Tag>}
        </div>
        <p className={`row-start-2 whitespace-nowrap text-sm @5xl:col-start-2 @5xl:row-start-1 ${due.late ? "font-bold text-bad-fg" : "text-muted"}`}>{due.late && <span className="mr-2 inline-block align-[-2px]"><Icon name="alert" size={14} /></span>}{due.text}</p>
        {unread && (
          <div className="relative col-span-2 rounded-tight border border-line bg-n-100 px-4 py-2 text-xs @5xl:col-span-1 @5xl:col-start-4 @5xl:row-start-1">
            <span className="absolute right-2 top-2 h-2 w-2 rounded-round bg-bad-fg" role="img" aria-label="Unread" />
            <p className="flex gap-2 pr-4"><b className="truncate">{unread.from}</b><span className="shrink-0 text-muted">{now ? relativeTime(unread.at, now) : ""}</span></p>
            <p className="truncate text-muted">{unread.count > 1 ? `${unread.count} new comments` : "New comment"}</p>
          </div>
        )}
      </Link>
    </li>
  );
}

/** What a requester sees under Projects: their own requests, grouped by where they are, with what needs them first. */
export function RequesterProjects() {
  const me = useMe();
  const [open, setOpen] = useState<Project[] | null>(null);
  const [closed, setClosed] = useState<Project[] | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [today, setToday] = useState("");
  const [now, setNow] = useState(0);
  const [tab, setTab] = useState<"list" | "calendar">("list");
  const [by, setBy] = useState<"status" | "deadline">("status");
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [needAction, setNeedAction] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [status, setStatus] = useState("");
  const [mine, setMine] = useState<"" | "submitted" | "copied">("");
  const [person, setPerson] = useState("");
  const [before, setBefore] = useState("");
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const [unread, setUnread] = useState<Record<string, Unread>>({});
  const [actionKeys, setActionKeys] = useState<Set<string>>(new Set());

  useEffect(() => { setToday(localDay()); setNow(Date.now()); }, []); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (!me) return;
    let live = true;
    Promise.all([projectsRepo.listProjects(me.id, "mine", "open"), projectsRepo.listProjects(me.id, "mine", "closed", CLOSED_LIMIT)])
      .then(([o, c]) => { if (live) { setOpen(o); setClosed(c); setError(""); } })
      .catch((e: Error) => { if (live) { setError(e.message); setOpen((v) => v ?? []); setClosed((v) => v ?? []); } });
    notificationsRepo.list().then((inbox) => {
      if (!live) return;
      const m: Record<string, Unread> = {};
      for (const n of inbox.items) if (!n.readAt && n.kind === "jira-comment" && n.projectKey) m[n.projectKey] ??= { from: n.fromName, at: n.createdAt, count: n.count ?? 1 };
      setUnread(m);
    }).catch(() => {});
    blocksRepo.mine().then((bs) => { if (live) setActionKeys(new Set(bs.map((b) => b.key))); }).catch(() => {});
    return () => { live = false; };
  }, [me, tick]);

  const all = useMemo(() => [...(open ?? []), ...(closed ?? [])], [open, closed]);
  const needs = (p: Project) => p.actionRequired || actionKeys.has(p.jiraKey);
  // Submitted = the person created it (they are its reporter). Anything else they can see, they were copied on.
  const isCopied = (p: Project) => !!me && p.requesterId !== me.id;
  const hasUnread = (p: Project) => !!unread[p.jiraKey] || p.newComments > 0;
  const unreadOf = (p: Project): Unread | undefined => unread[p.jiraKey] ?? (p.newComments > 0 ? { from: "New activity", at: new Date().toISOString(), count: p.newComments } : undefined);
  const statuses = useMemo(() => [...new Set(all.map((p) => p.statusName ?? p.stage))].sort(), [all]);
  const people = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of all) { if (p.assigneeId && p.assigneeName) m.set(p.assigneeId, p.assigneeName); if (p.requesterId && p.requesterName) m.set(p.requesterId, p.requesterName); }
    m.delete(me?.id ?? "");
    return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [all, me]);

  const filtersOn = needAction || unreadOnly || !!mine || !!status || !!person || !!before;
  const clearFilters = () => { setNeedAction(false); setUnreadOnly(false); setMine(""); setStatus(""); setPerson(""); setBefore(""); };
  const term = q.trim().toLowerCase();
  const shown = useMemo(() => all.filter((p) =>
    (!mine || (mine === "copied") === isCopied(p)) && (!needAction || needs(p)) && (!unreadOnly || hasUnread(p)) && (!status || (p.statusName ?? p.stage) === status) &&
    (!person || p.assigneeId === person || p.requesterId === person || p.collaboratorIds.includes(person)) && (!before || (p.deadline && p.deadline <= before)) &&
    (!term || p.title.toLowerCase().includes(term) || p.jiraKey.toLowerCase().includes(term))), [all, mine, me, needAction, unreadOnly, status, person, before, term, actionKeys, unread]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    if (by === "status") return GROUPS.map((g) => ({ id: g.id as string, label: g.label, rows: shown.filter((p) => p.group === g.id), collapsible: g.id === "closed" }));
    const live = shown.filter((p) => p.group !== "closed");
    const bucket = (p: Project) => (!p.deadline ? "none" : dayDiff(p.deadline, today || localDay()) < 0 ? "late" : dayDiff(p.deadline, today || localDay()) <= 7 ? "week" : "later");
    return [
      { id: "late", label: "Overdue", rows: live.filter((p) => bucket(p) === "late"), collapsible: false },
      { id: "week", label: "Due in the next 7 days", rows: live.filter((p) => bucket(p) === "week"), collapsible: false },
      { id: "later", label: "Later", rows: live.filter((p) => bucket(p) === "later"), collapsible: false },
      { id: "none", label: "No due date", rows: live.filter((p) => bucket(p) === "none"), collapsible: false },
      { id: "closed", label: "Closed", rows: shown.filter((p) => p.group === "closed"), collapsible: true },
    ];
  }, [shown, by, today]);

  const openCount = (open ?? []).filter((p) => p.group === "open").length;
  const actionCount = all.filter(needs).length;
  const unreadCount = all.filter(hasUnread).length;

  return (
    <main className="page">
      <PageTitle>Projects</PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={() => setNeedAction(!needAction)} aria-pressed={needAction} className="chip">Action required{actionCount > 0 && <span className="rounded-round bg-warn-bg px-2 text-xs text-warn-fg">{actionCount}</span>}</button>
        <button onClick={() => setUnreadOnly(!unreadOnly)} aria-pressed={unreadOnly} className="chip">Unread messages{unreadCount > 0 && <span className="rounded-round bg-info-bg px-2 text-xs text-info-fg">{unreadCount}</span>}</button>
        <FilterPill label="Project" value={mine === "submitted" ? "Submitted by me" : mine === "copied" ? "Copied on" : ""} onClear={() => setMine("")}>
          {(close) => ([["submitted", "Submitted by me"], ["copied", "Copied on"]] as const).map(([id, label]) => <FilterOption key={id} label={label} selected={mine === id} onSelect={() => { setMine(id); close(); }} />)}
        </FilterPill>
        <FilterPill label="Status" value={status} onClear={() => setStatus("")}>
          {(close) => statuses.map((s) => <FilterOption key={s} label={s} selected={status === s} onSelect={() => { setStatus(s); close(); }} />)}
        </FilterPill>
        <FilterPill label="Collaborator" value={people.find((u) => u.id === person)?.name ?? ""} onClear={() => setPerson("")}>
          {(close) => people.length === 0 ? <p className="px-4 py-2 text-sm text-muted">No one else is on your projects yet.</p> : people.map((u) => <FilterOption key={u.id} label={u.name} selected={person === u.id} onSelect={() => { setPerson(u.id); close(); }} />)}
        </FilterPill>
        <FilterPill label="Deadline" value={before ? `by ${shortDate(before)}` : ""} onClear={() => setBefore("")} width="w-72">
          {(close) => (
            <div>
              {PRESETS.map((p) => { const d = p.at(today || localDay()); return <FilterOption key={p.label} label={p.label} selected={before === d} onSelect={() => { setBefore(d); close(); }} />; })}
              <div className="mt-2 border-t border-line p-2"><DatePicker value={before} onChange={(d) => { setBefore(d); close(); }} placeholder="Pick a date" ariaLabel="Due by date" /></div>
            </div>
          )}
        </FilterPill>
        {filtersOn && <button onClick={clearFilters} className="btn btn-sm btn-ghost text-muted"><Icon name="x" size={14} /> Clear filters</button>}
        <div className="ml-auto flex items-center gap-2">
          {searching && <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" aria-label="Search projects" className="h-8 w-48 rounded-round border border-control bg-white px-4 text-sm" />}
          <button onClick={() => { if (searching) setQ(""); setSearching(!searching); }} aria-label={searching ? "Close search" : "Search projects"} aria-pressed={searching} className="btn btn-sm btn-icon btn-ghost"><Icon name={searching ? "x" : "search"} size={16} /></button>
          <label className="flex items-center gap-2 text-sm text-muted">Display by
            <select value={by} onChange={(e) => setBy(e.target.value as "status" | "deadline")} className="h-8 rounded-tight border border-control bg-white px-2 text-sm font-medium text-ink">
              <option value="status">Status</option>
              <option value="deadline">Deadline</option>
            </select>
          </label>
        </div>
      </div>

      <div role="tablist" aria-label="View" className="mb-6 flex gap-6 border-b border-line">
        {([["list", "List", "listStart"], ["calendar", "Calendar", "calendarDays"]] as const).map(([id, label, icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px flex h-10 items-center gap-2 border-b-2 text-sm font-medium ${tab === id ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}><Icon name={icon} size={16} />{label}</button>
        ))}
      </div>

      <StaleNotice />
      {error && (
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1"><Callout tone="bad" icon="alert">Couldn&apos;t load your projects: {error}</Callout></div>
          <button onClick={() => setTick((t) => t + 1)} className="btn btn-md btn-secondary">Try again</button>
        </div>
      )}

      {open === null ? <div className="flex justify-center py-24 text-brand"><LogoLoader size={96} label="Loading your projects" /></div> : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
            {tab === "calendar" ? <CalendarMode projects={shown} mode="month" startAt={today || undefined} /> : (
              <>
                {all.length === 0 && !error && <p className="rounded-loose border border-dashed border-control p-8 text-center text-sm text-muted">You haven&apos;t submitted any projects yet. Use New project to start one.</p>}
                {groups.filter((g) => g.rows.length > 0 || g.id === "open" || g.id === "closed" || by === "status").map((g) => {
                  const folded = !!shut[g.id];
                  return (
                    <section key={g.id} className="mb-6" aria-label={g.label}>
                      <h2 className="mb-2 text-sm font-bold">
                        <button onClick={() => setShut({ ...shut, [g.id]: !folded })} aria-expanded={!folded} className="flex items-center gap-2 rounded-tight hover:text-brand">
                          <Icon name={folded ? "chevronRight" : "chevronDown"} size={14} />{g.label}<span className="font-normal text-muted">{g.rows.length}</span>
                        </button>
                      </h2>
                      {!folded && g.id === "closed" && (closed?.length ?? 0) >= CLOSED_LIMIT && <p className="mb-2 pl-6 text-xs text-muted">Showing your {CLOSED_LIMIT} most recently closed projects. Search finds older ones.</p>}
                      {!folded && (g.rows.length === 0 ? <p className="pl-6 text-sm text-muted">Nothing here.</p> : (
                        <ul className="card @container divide-y divide-line overflow-hidden">
                          {g.rows.map((p) => <Row key={p.id} p={p} today={today} now={now} unread={unreadOf(p)} action={needs(p)} copied={isCopied(p)} />)}
                        </ul>
                      ))}
                    </section>
                  );
                })}
              </>
            )}
          </div>

          <aside aria-label="Summary" className="card p-4 xl:sticky xl:top-8">
            <h2 className="eyebrow text-muted">Summary</h2>
            {([["Open projects", String(openCount)], ["Need your action", String(actionCount)], ["Unread messages", String(unreadCount)], ["Closed", closed ? String(closed.length) : "–"]] as const).map(([label, value], i) => (
              <div key={label} className={`flex items-baseline justify-between gap-4 py-4 ${i > 0 ? "border-t border-line" : ""}`}>
                <span className="text-sm">{label}</span>
                <span className="text-2xl font-bold tabular-nums">{value}</span>
              </div>
            ))}
          </aside>
        </div>
      )}
    </main>
  );
}

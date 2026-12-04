// Builds "what to work on today" from three inputs: my open tickets, my calendar, my own tasks.
// Pure and deterministic so the same inputs always give the same plan and it can be tested without a browser.
import { zonedToInstant } from "@/lib/time";
import type { PersonalTask, Project } from "@/lib/types";

export type DayEvent = { id: string; title: string; start: string; end: string; allDay: boolean; link?: string; meetLink?: string };

export type FocusItem =
  | { kind: "ticket"; id: string; key: string; title: string; reason: string; rank: number; project: Project }
  | { kind: "task"; id: string; title: string; reason: string; rank: number; task: PersonalTask };

export type Slot = { start: number; end: number };

const DAY = 864e5;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayNum = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / DAY; };
/** Whole days from `from` to `to` (negative when `to` is earlier). */
export const daysBetween = (from: string, to: string) => dayNum(to) - dayNum(from);

const weekday = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" });
const short = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** The moment a task is due, when it has a time. */
export function taskInstant(t: PersonalTask, localTz: string): number | null {
  if (!t.date || !t.time) return null;
  return +new Date(zonedToInstant(t.date, t.time, t.tz || localTz));
}

function dueWords(date: string | undefined, today: string): { text: string; urgency: number } | null {
  if (!date) return null;
  const d = daysBetween(today, date);
  if (d < 0) return { text: d === -1 ? "Overdue since yesterday" : `Overdue by ${-d} days`, urgency: 0 };
  if (d === 0) return { text: "Due today", urgency: 1 };
  if (d === 1) return { text: "Due tomorrow", urgency: 2 };
  if (d <= 6) return { text: `Due ${weekday(date)}`, urgency: 3 + d / 10 };
  return { text: `Due ${short(date)}`, urgency: 10 };
}

/**
 * Orders what needs attention. Overdue first, then due today, then things that are stuck or at risk,
 * then what's due soon. Tickets with no deadline that are already moving come after anything dated.
 * Far-off work is left out so the list stays about today.
 */
export function focusList(projects: Project[], tasks: PersonalTask[], today: string): FocusItem[] {
  const out: FocusItem[] = [];
  for (const p of projects) {
    if (p.group === "closed") continue;
    const due = dueWords(p.deadline || undefined, today);
    const blocked = p.flag === "blocked";
    const risky = p.flag === "at-risk" || p.flag === "needs-info";
    const reasons: string[] = [];
    if (due && due.urgency < 10) reasons.push(due.text);
    if (blocked) reasons.push("Blocked: chase the unblock");
    else if (risky) reasons.push(p.flag === "at-risk" ? "Marked at risk" : "Needs more info");
    if (p.actionRequired) reasons.push("Feedback waiting");
    if (!reasons.length) {
      // In progress and moving, but nothing forcing it today.
      if (p.stage !== "In progress" && p.stage !== "In feedback") continue;
      reasons.push(p.deadline ? due!.text : "In progress, no deadline set");
    }
    const urgency = due ? due.urgency : 9;
    out.push({ kind: "ticket", id: p.jiraKey, key: p.jiraKey, title: p.title, reason: reasons.join(" · "), project: p, rank: urgency + (blocked ? -0.4 : 0) + (risky ? -0.2 : 0) + (p.actionRequired ? -0.1 : 0) });
  }
  for (const t of tasks) {
    if (t.done) continue;
    const due = dueWords(t.date, today);
    if (due && due.urgency >= 10) continue;
    if (!due) continue; // undated tasks live in the task list, not in today's plan
    out.push({ kind: "task", id: t.id, title: t.title, reason: due.text + (t.time && due.urgency <= 1 ? ` at ${t.time}` : ""), task: t, rank: due.urgency - 0.05 });
  }
  return out.sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title));
}

/** Gaps of at least `minMinutes` between meetings inside working hours (local time), starting no earlier than `now`. */
export function openSlots(events: DayEvent[], tasks: PersonalTask[], day: string, now: number, localTz: string, opts = { startHour: 9, endHour: 18, minMinutes: 45 }): Slot[] {
  const dayStart = +new Date(`${day}T00:00:00`);
  const wStart = Math.max(dayStart + opts.startHour * 36e5, now);
  const wEnd = dayStart + opts.endHour * 36e5;
  const busy: Slot[] = events
    .filter((e) => !e.allDay)
    .map((e) => ({ start: +new Date(e.start), end: +new Date(e.end) }));
  // A task with a time is a commitment too; hold 30 minutes for it.
  for (const t of tasks) {
    if (t.done || t.date !== day || !t.time) continue;
    const at = taskInstant(t, localTz);
    if (at !== null && at >= dayStart && at < dayStart + DAY) busy.push({ start: at, end: at + 30 * 6e4 });
  }
  busy.sort((a, b) => a.start - b.start);
  const slots: Slot[] = [];
  let cursor = wStart;
  for (const b of busy) {
    if (b.end <= cursor) continue;
    if (b.start - cursor >= opts.minMinutes * 6e4 && b.start <= wEnd) slots.push({ start: cursor, end: Math.min(b.start, wEnd) });
    cursor = Math.max(cursor, b.end);
  }
  if (wEnd - cursor >= opts.minMinutes * 6e4) slots.push({ start: cursor, end: wEnd });
  return slots;
}

export type Suggestion = { slot: Slot; item: FocusItem };

/** Puts the most urgent items into the longest open stretches, one per stretch, earliest first. */
export function suggest(focus: FocusItem[], slots: Slot[]): Suggestion[] {
  const tickets = focus.filter((f) => f.kind === "ticket").slice(0, slots.length);
  const longest = [...slots].sort((a, b) => b.end - b.start - (a.end - a.start)).slice(0, tickets.length).sort((a, b) => a.start - b.start);
  return tickets.map((item, i) => ({ item, slot: longest[i] }));
}

export const minutes = (ms: number) => Math.round(ms / 6e4);
export const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);
export const localDay = (d = new Date()) => iso(d);

/** One plain sentence for the top of the page. */
export function headline(events: DayEvent[], focus: FocusItem[], today: string, slots: Slot[]): string {
  const timed = events.filter((e) => !e.allDay);
  const meetMs = timed.reduce((n, e) => n + (+new Date(e.end) - +new Date(e.start)), 0);
  const overdue = focus.filter((f) => f.reason.startsWith("Overdue")).length;
  const dueToday = focus.filter((f) => f.reason.startsWith("Due today")).length;
  const parts: string[] = [];
  parts.push(timed.length ? `${timed.length} meeting${timed.length === 1 ? "" : "s"} (${hm(minutes(meetMs))})` : "No meetings");
  if (overdue) parts.push(`${overdue} overdue`);
  if (dueToday) parts.push(`${dueToday} due today`);
  const big = [...slots].sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  const tail = big ? ` Your longest open stretch is ${hm(minutes(big.end - big.start))}.` : timed.length ? " There's no open stretch left today." : "";
  return `${parts.join(", ")}.${tail}`;
}

// ---- Dashboard numbers ----

export type StatusKey = "review" | "risk" | "progress" | "tasks" | "notstarted";

export type HealthKey = "done" | "ontrack" | "risk" | "overdue" | "todo";

/** One palette for how work is doing, used by the capacity gauge, the timelines and the meters. Green 200, Green 500, Yellow 500, Orange 400, Teal 400. */
export const HEALTH: Record<HealthKey, { label: string; color: string; icon: "circleCheck" | "loader" | "shieldAlert" | "alarmClock" | "clipboardCheck" }> = {
  done: { label: "Completed", color: "var(--color-data-done)", icon: "circleCheck" },
  ontrack: { label: "On track", color: "var(--color-data-ontrack)", icon: "loader" },
  risk: { label: "At risk or blocked", color: "var(--color-data-risk)", icon: "shieldAlert" },
  overdue: { label: "Overdue", color: "var(--color-data-overdue)", icon: "alarmClock" },
  todo: { label: "To do", color: "var(--color-data-todo)", icon: "clipboardCheck" },
};

/** Where an open ticket stands. A passed deadline wins over a flag, and work that hasn't started can't be at risk. */
export function healthOf(p: Project, today?: string): Exclude<HealthKey, "done"> {
  if (today && p.deadline && p.deadline < today) return "overdue";
  const k = statusOf(p);
  return k === "risk" ? "risk" : k === "notstarted" ? "todo" : "ontrack";
}

function statusOf(p: Project): StatusKey {
  if (p.flag === "blocked" || p.flag === "at-risk" || p.flag === "needs-info" || p.flag === "on-hold") return "risk";
  if (p.stage === "In review" || p.stage === "In feedback") return "review";
  if (p.stage === "In progress") return "progress";
  return "notstarted";
}

export type Timeline = { pct: number; daysLeft: number | null; state: "ok" | "watch" | "late" | "none"; from: string; to: string };

/** Where a ticket is between the day it was submitted and its deadline. */
export function timeline(p: Project, today: string): Timeline {
  const from = p.startDate || p.submittedAt;
  if (!p.deadline) return { pct: 0, daysLeft: null, state: "none", from, to: "" };
  const total = daysBetween(from, p.deadline);
  const used = daysBetween(from, today);
  const daysLeft = daysBetween(today, p.deadline);
  const pct = daysLeft < 0 ? 100 : total <= 0 ? 100 : Math.max(0, Math.min(100, Math.round((used / total) * 100)));
  const state = daysLeft < 0 ? "late" : pct >= 80 && p.stage !== "In feedback" && p.stage !== "In review" ? "watch" : "ok";
  return { pct, daysLeft, state, from, to: p.deadline };
}

export const STAGES_ORDER = ["Submitted", "In review", "In progress", "In feedback", "Delivered"] as const;

// ---- Timeline (Gantt) and completion gauge ----

export type GanttBar = {
  key: string;
  title: string;
  /** 0-based day columns inside the window, already clipped to it */
  from: number;
  to: number;
  clippedLeft: boolean;
  clippedRight: boolean;
  color: string;
  late: boolean;
  project: Project;
};

const addDay = (s: string, n: number) => { const [y, m, d] = s.split("-").map(Number); return iso(new Date(y, m - 1, d + n)); };
export { addDay };

/** Open tickets whose submitted-to-deadline span overlaps the window. Tickets with no deadline have no span and are skipped. */
export function ganttBars(projects: Project[], windowStart: string, days: number, today: string): { bars: GanttBar[]; undated: number } {
  const winEnd = addDay(windowStart, days - 1);
  const color = (p: Project) => HEALTH[healthOf(p, today)].color;
  const bars: GanttBar[] = [];
  let undated = 0;
  for (const p of projects) {
    if (p.group === "closed") continue;
    if (!p.deadline) { undated++; continue; }
    const from0 = p.startDate || p.submittedAt;
    const start = from0 < p.deadline ? from0 : p.deadline;
    if (start > winEnd || p.deadline < windowStart) continue;
    const s = start < windowStart ? windowStart : start;
    const e = p.deadline > winEnd ? winEnd : p.deadline;
    bars.push({ key: p.jiraKey, title: p.title, from: daysBetween(windowStart, s), to: daysBetween(windowStart, e), clippedLeft: start < windowStart, clippedRight: p.deadline > winEnd, color: color(p), late: p.deadline < today, project: p });
  }
  return { bars: bars.sort((a, b) => a.project.deadline.localeCompare(b.project.deadline) || a.title.localeCompare(b.title)), undated };
}

/** Closed without being finished: cancelled, won't do, declined or a duplicate. Jira files these under Done, but they aren't delivered work. */
export const wasCancelled = (p: Pick<Project, "statusName" | "resolution">): boolean => /cancel|won.?t do|wont do|declin|reject|duplicate/i.test(`${p.statusName ?? ""} ${p.resolution ?? ""}`);

export type Completion = { done: number; cancelled: number; onTrack: number; atRisk: number; overdue: number; todo: number; total: number; healthy: number; committed: number; pct: number };

/**
 * Where all the work stands, across my tickets (open, plus recently closed) and my tasks.
 * Overdue wins over at-risk (a late ticket is late whatever its flag). Not started work is counted but can't be late,
 * so it stays out of the percentage: pct = (finished + on track) / (finished + on track + at risk + overdue).
 * 100% means everything that has begun is healthy, not that nothing is going on.
 */
export function completion(projects: Project[], tasks: PersonalTask[], today?: string): Completion {
  let done = 0, cancelled = 0, onTrack = 0, atRisk = 0, overdue = 0, todo = 0;
  for (const p of projects) {
    if (p.group === "closed") { if (wasCancelled(p)) cancelled++; else done++; continue; }
    const h = healthOf(p, today);
    if (h === "overdue") overdue++; else if (h === "risk") atRisk++; else if (h === "todo") todo++; else onTrack++;
  }
  for (const t of tasks) {
    if (t.done) { if (!today || recentlyDone(t, today)) done++; }
    else todo++;
  }
  const healthy = done + onTrack;
  const committed = healthy + atRisk + overdue;
  return { done, cancelled, onTrack, atRisk, overdue, todo, total: committed + todo, healthy, committed, pct: committed ? Math.round((healthy / committed) * 100) : 0 };
}

export function relativeTime(at: string, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - +new Date(at)) / 6e4));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

export type DueToday = { tickets: Project[]; tasks: PersonalTask[] };

/**
 * Everything due today: open Jira tickets with today's deadline, and open personal tasks (the ones backed up to
 * Google Tasks) dated today. Timed tasks come first, in time order. The tile count and the list both use this.
 */
export function dueTodayItems(projects: Project[], tasks: PersonalTask[], today: string): DueToday {
  return {
    tickets: projects.filter((p) => p.group !== "closed" && p.deadline === today).sort((a, b) => a.title.localeCompare(b.title)),
    tasks: tasks.filter((t) => !t.done && t.date === today).sort((a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99") || a.title.localeCompare(b.title)),
  };
}

// ---- The six status tiles on My Day. Each tile's number and its list come from the same function. ----

export type TileKind = "open" | "due" | "progress" | "blocked" | "overdue" | "done";

/** Done tasks only count for 14 days, matching the "Last 14 days" label. A task with no recorded time counts. */
const recentlyDone = (t: PersonalTask, today: string) => t.done && (!t.doneAt || daysBetween(localDay(new Date(t.doneAt)), today) <= 14);

export function tileItems(kind: TileKind, projects: Project[], tasks: PersonalTask[], today: string): DueToday {
  const open = projects.filter((p) => p.group !== "closed");
  const byTitle = (a: Project, b: Project) => a.title.localeCompare(b.title);
  switch (kind) {
    case "open":
      return { tickets: open.sort(byTitle), tasks: tasks.filter((t) => !t.done) };
    case "due":
      return dueTodayItems(projects, tasks, today);
    case "progress":
      return {
        tickets: open.filter((p) => p.stage === "In progress" || p.stage === "In review" || p.stage === "In feedback").sort(byTitle),
        tasks: tasks.filter((t) => !t.done && (t.lane === "progress" || t.lane === "review")),
      };
    case "blocked":
      return { tickets: open.filter((p) => p.flag === "blocked").sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999")), tasks: [] };
    case "overdue":
      return {
        tickets: open.filter((p) => p.deadline && p.deadline < today).sort((a, b) => a.deadline.localeCompare(b.deadline)),
        tasks: tasks.filter((t) => !t.done && t.date && t.date < today).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "")),
      };
    case "done":
      return {
        tickets: projects.filter((p) => p.group === "closed").sort((a, b) => (b.resolvedAt ?? "").localeCompare(a.resolvedAt ?? "")),
        tasks: tasks.filter((t) => recentlyDone(t, today)).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")),
      };
  }
}

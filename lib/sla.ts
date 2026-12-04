import type { Project, ProjectType } from "@/lib/types";
import { wasCancelled } from "@/lib/myday/plan";

// SLA health: how much finished work came in within the turnaround the team agreed for that kind of request.
// It is a measure of how the process is doing, not of any one person: a ticket that ran long is a data point about the request
// (size, waiting on feedback, scope), and the clock pauses while a ticket is blocked on someone else.

export type SlaTargets = Partial<Record<ProjectType, number>>;

/** Starting targets, in working-agnostic calendar days. Admins change them in Preferences > System settings. */
export const DEFAULT_SLA_DAYS: Record<ProjectType, number> = { Graphic: 5, Social: 3, Print: 7, Web: 10, Video: 10, Copy: 3, Campaign: 15, Other: 5 };
export const SLA_TYPES: ProjectType[] = ["Graphic", "Social", "Print", "Web", "Video", "Copy", "Campaign", "Other"];
export const SLA_MIN = 1;
export const SLA_MAX = 90;
/** A person's figure only shows once they have this many finished tickets, so one ticket can't swing it. */
export const SLA_MIN_SAMPLE = 5;

export const targetFor = (targets: SlaTargets, type: ProjectType): number => targets[type] ?? DEFAULT_SLA_DAYS[type] ?? DEFAULT_SLA_DAYS.Other;

const dayNum = (iso: string) => Math.floor(Date.parse(`${iso.slice(0, 10)}T12:00:00Z`) / 86_400_000);

/** Days from when work started (its start date, else when it was submitted) to when it finished (the day it was really delivered if known, else when the ticket was closed), minus days spent blocked. */
export function turnaroundDays(p: Pick<Project, "startDate" | "submittedAt" | "resolvedAt">, blockedDays = 0, finishedOn?: string): number | null {
  const end = finishedOn ?? p.resolvedAt;
  if (!end) return null;
  const from = p.startDate || p.submittedAt;
  if (!from) return null;
  return Math.max(0, dayNum(end) - dayNum(from) - blockedDays);
}

export type SlaByType = { type: ProjectType; n: number; within: number; avgDays: number; target: number };
export type SlaHealth = {
  n: number;
  within: number;
  /** 0..100, or null when nothing has finished in the window */
  score: number | null;
  /** how many points the score moved against the window before it (null when either window is too small to compare) */
  trend: number | null;
  /** days the clock was paused while tickets were blocked, and on how many tickets */
  pausedDays: number;
  pausedTickets: number;
  byType: SlaByType[];
};

/**
 * Health over the last `windowDays` days (by finish date), with a trend against the `windowDays` before that.
 * `blocked` maps a ticket key to the days it spent blocked; those days don't count against the target.
 */
export function slaHealth(closed: Project[], targets: SlaTargets, blocked: Record<string, number>, today: string, windowDays = 90, finish: Record<string, string> = {}): SlaHealth {
  const t = dayNum(today);
  const inWindow = (p: Project, from: number, to: number) => { if (!p.resolvedAt) return false; const d = dayNum(p.resolvedAt); return d > t - to && d <= t - from; };
  const grade = (list: Project[]) => {
    let within = 0, pausedDays = 0, pausedTickets = 0;
    const by = new Map<ProjectType, { n: number; within: number; days: number }>();
    for (const p of list) {
      const b = blocked[p.jiraKey] ?? 0;
      const days = turnaroundDays(p, b, finish[p.jiraKey]);
      if (days === null) continue;
      const ok = days <= targetFor(targets, p.type);
      if (ok) within++;
      if (b > 0) { pausedDays += b; pausedTickets++; }
      const e = by.get(p.type) ?? { n: 0, within: 0, days: 0 };
      e.n++; e.days += days; if (ok) e.within++;
      by.set(p.type, e);
    }
    const n = [...by.values()].reduce((a, e) => a + e.n, 0);
    const byType = [...by].map(([type, e]) => ({ type, n: e.n, within: e.within, avgDays: Math.round((e.days / e.n) * 10) / 10, target: targetFor(targets, type) })).sort((a, b) => b.n - a.n);
    return { n, within, score: n ? Math.round((within / n) * 100) : null, pausedDays: Math.round(pausedDays), pausedTickets, byType };
  };
  const real = closed.filter((p) => !wasCancelled(p));
  const now = grade(real.filter((p) => inWindow(p, 0, windowDays)));
  const before = grade(real.filter((p) => inWindow(p, windowDays, windowDays * 2)));
  const trend = now.score !== null && before.score !== null && now.n >= 3 && before.n >= 3 ? now.score - before.score : null;
  return { ...now, trend };
}

/** The words for a score. Neutral on purpose: a low number points at targets or workload, not at people. */
export function slaBand(score: number): { label: string; tone: "ok" | "watch" | "stretch" } {
  if (score >= 85) return { label: "Healthy", tone: "ok" };
  if (score >= 65) return { label: "Mostly within target", tone: "watch" };
  return { label: "Often running past target", tone: "stretch" };
}

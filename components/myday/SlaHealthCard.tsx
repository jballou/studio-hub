"use client";

import { Icon } from "@/components/ui/Icon";
import { SLA_MIN_SAMPLE, slaBand, type SlaHealth } from "@/lib/sla";
import { SLA_WINDOW } from "@/hooks/useSlaHealth";

const BAND_COLOR = { ok: "var(--color-data-ontrack)", watch: "var(--color-data-risk)", stretch: "var(--color-data-overdue)" } as const;

/**
 * How finished work compares with the turnaround agreed for its kind of request. It describes the process, not the person:
 * a ticket that ran long is a fact about the request, and the clock pauses while it waits on someone else.
 */
export function SlaHealthCard({ health, who = "your" }: { health: SlaHealth | null; who?: "your" | "the team's" }) {
  if (!health) return <div className="skeleton h-24 w-full" aria-hidden="true" />;
  const enough = health.n >= SLA_MIN_SAMPLE && health.score !== null;
  const band = enough ? slaBand(health.score!) : null;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
        <span className="font-bold">SLA health</span>
        <span className="text-xs text-muted">Last {SLA_WINDOW} days</span>
      </div>
      {!enough ? (
        <>
          <p className="text-sm text-muted">{health.n === 0 ? `Nothing has finished in the last ${SLA_WINDOW} days yet.` : `${health.n} of ${SLA_MIN_SAMPLE} finished tickets so far. A figure shows once there are enough to be meaningful.`}</p>
          <div role="progressbar" aria-label="Finished tickets needed" aria-valuemin={0} aria-valuemax={SLA_MIN_SAMPLE} aria-valuenow={Math.min(health.n, SLA_MIN_SAMPLE)} className="mt-2 h-2.5 overflow-hidden rounded-round bg-n-150">
            <div className="h-full rounded-round bg-n-400" style={{ width: `${(Math.min(health.n, SLA_MIN_SAMPLE) / SLA_MIN_SAMPLE) * 100}%` }} />
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span><span className="text-2xl font-bold tabular-nums">{health.score}</span><span className="text-lg font-bold text-muted">%</span></span>
            <span className="text-sm text-muted">within target</span>
          </div>
          <div role="meter" aria-label="Share of finished tickets within target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={health.score!} className="mt-2 h-2.5 overflow-hidden rounded-round bg-n-150">
            <div className="h-full rounded-round" style={{ width: `${Math.max(health.score!, 2)}%`, background: BAND_COLOR[band!.tone] }} />
          </div>
          <p className="mt-2 text-xs text-muted">
            <b className="font-bold text-ink">{band!.label}.</b> {health.within} of {health.n} finished tickets came in within their target turnaround.
            {health.trend !== null && health.trend !== 0 && (
              <span className="ml-2 inline-flex items-center gap-2 whitespace-nowrap font-medium text-ink">
                <span className={health.trend > 0 ? "rotate-180" : ""} aria-hidden="true"><Icon name="arrowDown" size={12} /></span>
                {Math.abs(health.trend)} {Math.abs(health.trend) === 1 ? "point" : "points"} {health.trend > 0 ? "up" : "down"} on the {SLA_WINDOW} days before
              </span>
            )}
          </p>
          {health.pausedDays > 0 && <p className="mt-2 text-xs text-muted">The clock was paused for {health.pausedDays} {health.pausedDays === 1 ? "day" : "days"} across {health.pausedTickets} {health.pausedTickets === 1 ? "ticket" : "tickets"} that were waiting on someone else.</p>}
          {health.byType.length > 0 && (
            <details className="mt-4 text-xs">
              <summary className="cursor-pointer font-medium text-brand hover:underline">Turnaround by request type</summary>
              <ul className="mt-2 space-y-2">
                {health.byType.map((t) => {
                  const over = t.avgDays > t.target;
                  return (
                    <li key={t.type}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium">{t.type} <span className="font-normal text-muted">· {t.n} finished</span></span>
                        <span className="tabular-nums text-muted">avg {t.avgDays} days · target {t.target}</span>
                      </div>
                      <div className="relative mt-2 h-2 rounded-round bg-n-150" aria-hidden="true">
                        <div className="h-2 rounded-round" style={{ width: `${Math.min(100, (t.avgDays / Math.max(t.target * 2, 1)) * 100)}%`, background: over ? "var(--color-data-overdue)" : "var(--color-data-ontrack)" }} />
                        <span className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: "50%" }} title={`Target: ${t.target} days`} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-muted">Where the average sits past the line, the target may be worth revisiting as much as the work. {who === "your" ? "" : "Shown for the whole team."}</p>
            </details>
          )}
        </>
      )}
    </div>
  );
}

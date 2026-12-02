"use client";

import { CloseButton } from "@/components/ui/CloseButton";
import { useEffect } from "react";
import Link from "next/link";
import { Tag } from "@/components/ui/Tag";
import { useMe } from "@/hooks/useMe";
import { formatTime } from "@/lib/calendar/csv";
import { dayLabel } from "@/lib/calendar/dates";
import { ITEM_TYPES, type CalendarItem } from "@/lib/calendar/types";
import { STATUS_TONE, TYPE_SHORT, TYPE_TONE } from "./meta";

const JIRA_BASE = "https://surveymonkey.atlassian.net";
const primary = "btn btn-md btn-primary";
const secondary = "btn btn-md btn-secondary";

type Panel = { kind: "item"; id: string } | { kind: "day"; day: string } | null;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-2 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function ItemPanel({
  panel, items, dayItems, hasProject, onPick, onClose,
}: {
  panel: Panel;
  items: CalendarItem[];
  dayItems: CalendarItem[];
  /** Jira keys that have a project home in the app */
  /** whether a ticket has its own page here */
  hasProject: (key: string) => boolean;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const open = !!panel;
  const me = useMe();
  // Only the creative team sends designs for feedback.
  const canSend = !me || me.role === "creative";
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!panel) return null;
  const item = panel.kind === "item" ? items.find((i) => i.id === panel.id) : undefined;
  const feedbackHref = item ? `/submit?title=${encodeURIComponent(item.title)}${item.jiraKey ? `&ticket=${item.jiraKey}` : ""}` : "/submit";

  return (
    <>
      <div className="fixed inset-0 z-30 bg-n-1000/20" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-label={item ? item.title : "Items on this day"}
        className="fixed right-0 top-0 z-40 flex h-screen w-full max-w-md flex-col overflow-y-auto border-l border-line bg-white p-6 shadow-xl"
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <CloseButton onClick={onClose} className="mb-2 self-end" />

        {panel.kind === "day" && (
          <>
            <h2 className="mb-4 text-lg font-bold">{dayLabel(panel.day, { weekday: "long", month: "long", day: "numeric" })}</h2>
            <ul className="space-y-2">
              {dayItems.map((i) => (
                <li key={i.id}>
                  <button onClick={() => onPick(i.id)} className="flex w-full items-center gap-2 rounded-loose border border-line p-4 text-left text-sm hover:border-brand">
                    <Tag tone={TYPE_TONE[i.type]}>{TYPE_SHORT[i.type]}</Tag>
                    <span className="min-w-0 flex-1 truncate font-medium">{i.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {panel.kind === "item" && !item && <p className="text-sm text-muted">This item is no longer in the calendar.</p>}

        {item && (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Tag tone={TYPE_TONE[item.type]}>{ITEM_TYPES.find((t) => t.id === item.type)?.label}</Tag>
              {item.type === "task" ? <Tag tone={item.status === "Published" ? "ok" : "neutral"}>{item.status === "Published" ? "Done" : "To do"}</Tag> : <Tag tone={STATUS_TONE[item.status]}>{item.status}</Tag>}
              {item.statusDerived && item.type !== "task" && <span className="text-xs text-muted" title="This source has no status column, so status is estimated from dates">estimated</span>}
            </div>
            <h2 className="mb-4 text-xl font-bold">{item.title}</h2>
            <dl className="divide-y divide-line border-y border-line">
              <Row label="Date">{dayLabel(item.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}{item.endDate && item.endDate !== item.date ? ` to ${dayLabel(item.endDate, { month: "short", day: "numeric" })}` : ""}{item.time != null ? ` · ${formatTime(item.time)}` : ""}</Row>
              {item.type !== "task" && item.dueDate && <Row label="Creative due">{dayLabel(item.dueDate, { weekday: "short", month: "short", day: "numeric" })}</Row>}
              {item.type !== "task" && <Row label="Owner">{item.owner}</Row>}
              {item.campaign && <Row label="Campaign">{item.campaign}</Row>}
              {item.channel && <Row label="Channel">{item.channel}</Row>}
              {item.type === "task" ? <Row label="Visible to">Only you</Row> : <Row label="Source">{item.sourceName} · {item.sourceRef}</Row>}
            </dl>
            {item.description && <p className="mt-4 whitespace-pre-wrap text-sm">{item.description}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              {/* Primary action first. Items tied to a known project open its home; others start a feedback request. */}
              {item.type === "task" ? (
                <Link href="/my-day" className={primary}>Open My Day</Link>
              ) : item.jiraKey && hasProject(item.jiraKey) ? (
                <>
                  <Link href={`/projects/${item.jiraKey}`} className={primary}>Open project</Link>
                  {canSend && <Link href={feedbackHref} className={secondary}>Submit for feedback</Link>}
                </>
              ) : canSend ? (
                <Link href={feedbackHref} className={primary}>Submit for feedback</Link>
              ) : null}
              {item.jiraKey && (
                <a href={`${JIRA_BASE}/browse/${item.jiraKey}`} target="_blank" rel="noopener noreferrer" className={secondary}>Open in Jira</a>
              )}
              {item.link && (
                <a href={item.link} target="_blank" rel="noopener noreferrer" className={secondary}>Open asset link</a>
              )}
            </div>
          </>
        )}
      </aside>
    </>
  );
}

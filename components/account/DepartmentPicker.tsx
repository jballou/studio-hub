"use client";

import { useState } from "react";
import { DEPARTMENTS } from "@/lib/usage/departments";

/** A department dropdown that saves as soon as you choose. Shared by Account, the first-run step and the reminder card. */
export function DepartmentPicker({ id, value, onSaved, className = "" }: { id: string; value: string; onSaved?: (department: string) => void; className?: string }) {
  const [current, setCurrent] = useState(value);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const change = async (next: string) => {
    setCurrent(next);
    setState("saving");
    const r = await fetch("/api/me/department", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ department: next }) }).catch(() => null);
    if (r?.ok) { setState("saved"); onSaved?.(next); } else setState("error");
  };
  // A value saved before this list existed stays selectable until it's replaced.
  const extra = current && !(DEPARTMENTS as readonly string[]).includes(current) ? [current] : [];
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2">
        <select id={id} value={current} onChange={(e) => void change(e.target.value)} className="h-10 w-full max-w-xs rounded-tight border border-control bg-white px-4 text-sm">
          <option value="">Choose your department</option>
          {[...DEPARTMENTS, ...extra].map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <span role="status" className={`text-sm ${state === "error" ? "text-bad-fg" : "text-muted"}`}>{state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "error" ? "Couldn't save. Try again." : ""}</span>
      </div>
    </div>
  );
}

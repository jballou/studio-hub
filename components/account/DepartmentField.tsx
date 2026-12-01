"use client";

import { useEffect, useState } from "react";
import { useMe } from "@/hooks/useMe";
import { isJira } from "@/lib/data/mode";

const SUGGESTIONS = ["Brand Creative", "Product Marketing", "Growth Marketing", "Demand Generation", "Content", "Web", "Lifecycle", "Product", "Design", "Sales", "Customer Success", "Support", "People", "Finance", "Legal", "IT", "Engineering", "Other"];

/** Your department. It is only used to group the usage numbers (Analytics, DAM usage); nobody sees your personal activity. */
export function DepartmentField() {
  const me = useMe();
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  useEffect(() => { if (me?.department) setValue(me.department); }, [me?.department]);
  if (!isJira) return null;
  const save = async () => {
    setState("saving");
    const r = await fetch("/api/me/department", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ department: value }) }).catch(() => null);
    setState(r?.ok ? "saved" : "error");
  };
  return (
    <div className="mt-4">
      <label htmlFor="dept" className="text-sm font-bold">Department</label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input id="dept" list="dept-options" value={value} maxLength={40} onChange={(e) => { setValue(e.target.value); setState("idle"); }} onBlur={() => { if (value !== (me?.department ?? "")) void save(); }}
          onKeyDown={(e) => { if (e.key === "Enter") void save(); }} placeholder="For example, Product Marketing" className="h-10 w-full max-w-xs rounded-tight border border-control bg-white px-4 text-sm" />
        <datalist id="dept-options">{SUGGESTIONS.map((d) => <option key={d} value={d} />)}</datalist>
        <span role="status" className={`text-sm ${state === "error" ? "text-bad-fg" : "text-muted"}`}>{state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "error" ? "Couldn't save. Try again." : ""}</span>
      </div>
      <p className="mt-2 text-sm text-muted">Optional. It only groups the Hub&apos;s usage numbers by team.</p>
    </div>
  );
}

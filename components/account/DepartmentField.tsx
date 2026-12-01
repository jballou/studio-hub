"use client";

import { useMe } from "@/hooks/useMe";
import { isJira } from "@/lib/data/mode";
import { DepartmentPicker } from "./DepartmentPicker";

/** Your department. It only groups the usage numbers (Analytics, DAM usage); nobody sees your personal activity. */
export function DepartmentField() {
  const me = useMe();
  if (!isJira || !me) return null;
  return (
    <div className="mt-4">
      <label htmlFor="dept" className="text-sm font-bold">Department</label>
      <DepartmentPicker key={me.department ?? ""} id="dept" value={me.department ?? ""} className="mt-2" />
      <p className="mt-2 text-sm text-muted">Only used to group the Hub&apos;s usage numbers by team.</p>
    </div>
  );
}

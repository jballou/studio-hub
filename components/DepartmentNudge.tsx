"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { DepartmentPicker } from "@/components/account/DepartmentPicker";
import { useMe } from "@/hooks/useMe";
import { isJira } from "@/lib/data/mode";
import { isPreview } from "@/lib/data/preview";

const KEY = "hub-dept-nudge";
const QUIET_DAYS = 7;

/** A small card for people who signed in before the department question existed. "Not now" hides it for a week. */
export function DepartmentNudge() {
  const me = useMe();
  const pathname = usePathname();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    let until = 0;
    try { until = Number(localStorage.getItem(KEY)) || 0; } catch { /* storage unavailable */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(Date.now() < until);
  }, []);
  if (!isJira || !me || me.department || hidden || isPreview() || /^\/(signin|welcome|review)/.test(pathname)) return null;
  const later = () => { try { localStorage.setItem(KEY, String(Date.now() + QUIET_DAYS * 86_400_000)); } catch { /* storage unavailable */ } setHidden(true); };
  return (
    <section aria-label="Your department" className="fixed bottom-4 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-tight border border-line bg-white p-4 shadow-xl">
      <label htmlFor="nudge-dept" className="text-sm font-bold">Which department are you in?</label>
      <p className="mb-2 text-xs text-muted">It only groups the Hub&apos;s usage numbers by team.</p>
      <DepartmentPicker id="nudge-dept" value="" onSaved={() => setTimeout(() => setHidden(true), 1200)} />
      <button onClick={later} className="mt-2 text-xs font-medium text-muted hover:underline">Not now</button>
    </section>
  );
}

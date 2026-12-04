"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { NewProjectButton } from "./NewProjectButton";
import { PresenceStack } from "./PresenceStack";

/**
 * The slim bar above each page: the page's title (drawn here by PageTitle) and the New project button.
 * Pages that sit inside a record, like a project, draw their own breadcrumb, so the bar never adds a second one.
 * The review workspace and sign-in pages have their own headers.
 */
export function TopBar() {
  const pathname = usePathname();
  // Phones keep the sidebar in a drawer, so the menu button carries the "waiting on you" pip.
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    const on = (e: Event) => setWaiting(Number((e as CustomEvent).detail) || 0);
    window.addEventListener("waiting-count", on);
    return () => window.removeEventListener("waiting-count", on);
  }, []);
  const inWorkspace = /^\/review\/[^/]+/.test(pathname);
  if (inWorkspace || pathname === "/signin" || pathname === "/welcome") return null;
  // Preferences and Analytics have their own tab strip right below, so the bar keeps its title but drops its rule to avoid a double stripe.
  const prefs = pathname.startsWith("/admin") || pathname.startsWith("/analytics");
  return (
    <header className={`shrink-0 text-sm text-muted ${prefs ? "" : "border-b border-line"}`}>
      <div className="column flex h-16 items-center gap-4">
        {/* Phones: the sidebar is a drawer, opened from here. */}
        <button onClick={() => window.dispatchEvent(new Event("sidebar-open"))} aria-label="Open menu" className="btn btn-ghost btn-icon relative -ml-2 shrink-0 md:hidden"><Icon name="menu" size={20} />{waiting > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-round bg-bad-fg ring-2 ring-white" role="img" aria-label={`${waiting} waiting on you`} />}</button>
        <div id="page-title" className="min-w-0 truncate text-xl font-bold text-ink empty:hidden" />
        <div className="ml-auto flex items-center gap-4"><PresenceStack /><NewProjectButton /></div>
      </div>
    </header>
  );
}

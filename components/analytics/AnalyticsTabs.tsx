"use client";

import { usePathname } from "next/navigation";
import { TabStrip } from "@/components/ui/TabStrip";
import { Callout } from "@/components/ui/Tag";
import { useMe } from "@/hooks/useMe";
import { isJira } from "@/lib/data/mode";

const TABS = [
  { href: "/analytics", label: "You", icon: "userRound" as const },
  { href: "/analytics/team", label: "Team", icon: "usersRound" as const },
  { href: "/analytics/dam", label: "DAM usage", icon: "image" as const },
];

/** Analytics is for the creative team and admins. Requesters never see the tabs or the pages (the numbers behind them check this on the server too). */
export function AnalyticsTabs({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const me = useMe();
  if (isJira && me && me.role !== "creative") return <main className="page [&>*:not(.fixed)]:max-w-3xl"><Callout tone="info" icon="alert">Analytics is for the creative team.</Callout></main>;
  return (
    <div className="flex w-full flex-1 flex-col">
      <TabStrip label="Analytics sections" tabs={TABS.map((t) => ({ ...t, active: t.href === "/analytics" ? pathname === "/analytics" : pathname.startsWith(t.href) }))} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

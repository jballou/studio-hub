"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";

export type TabItem = { href: string; label: string; icon: IconName; active: boolean };

/** Browser-style tabs above a page. The active tab joins the page below it; the rest are darker. With `collapse`, inactive tabs shrink to icons on narrow screens. */
export function TabStrip({ label, tabs, collapse = false }: { label: string; tabs: TabItem[]; collapse?: boolean }) {
  return (
    <nav aria-label={label} className="@container flex items-end gap-2 border-b border-line px-4 pt-4 md:px-8">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} title={t.label} aria-current={t.active ? "page" : undefined} className={`-mb-px flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-t-tight border px-4 text-sm font-medium ${t.active ? "border-line border-b-background bg-background text-brand" : "border-transparent bg-n-150 text-n-700 hover:bg-n-200 hover:text-n-1000"}`}>
          <Icon name={t.icon} size={16} /><span className={collapse && !t.active ? "sr-only @[88rem]:not-sr-only" : ""}>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}

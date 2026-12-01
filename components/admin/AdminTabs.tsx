"use client";

import { usePathname } from "next/navigation";
import { type IconName } from "@/components/ui/Icon";
import { TabStrip } from "@/components/ui/TabStrip";
import { useMe } from "@/hooks/useMe";

const TABS: { href: string; label: string; adminOnly: boolean; icon: IconName }[] = [
  { href: "/admin/brief", label: "Brief builder", adminOnly: false, icon: "flowVertical" },
  { href: "/admin/users", label: "Users", adminOnly: true, icon: "folderUsers" },
  { href: "/admin/okr", label: "OKRs", adminOnly: true, icon: "goal" },
  { href: "/admin/brand", label: "Brand library", adminOnly: true, icon: "bookType" },
  { href: "/admin/tags", label: "Image tags", adminOnly: false, icon: "tags" },
  { href: "/admin/agent", label: "Bot sandbox", adminOnly: true, icon: "bot" },
  { href: "/admin/activity", label: "Activity", adminOnly: true, icon: "activity" },
  { href: "/admin/settings", label: "System settings", adminOnly: true, icon: "cog" },
  { href: "/admin/trash", label: "Trash", adminOnly: false, icon: "trash" },
];

/** The whole creative team can edit the brief questions; people, activity and system checks are for admins. */
export function AdminTabs() {
  const pathname = usePathname();
  const me = useMe();
  return <TabStrip label="Admin sections" collapse tabs={TABS.filter((t) => !t.adminOnly || me?.isAdmin).map((t) => ({ href: t.href, label: t.label, icon: t.icon, active: pathname.startsWith(t.href) }))} />;
}

"use client";

import { useEffect, useState } from "react";
import { projectsRepo } from "@/lib/data";
import { slaRepo } from "@/lib/data/sla";
import { slaHealth, type SlaHealth, type SlaTargets } from "@/lib/sla";
import type { Project } from "@/lib/types";

export type SlaData = { closed: Project[]; targets: SlaTargets; blocked: Record<string, number> };
export const SLA_WINDOW = 90;

/** Loads what SLA health needs once: everything finished in the last two windows, the targets, and how long each ticket was blocked. */
export function useSlaData(enabled: boolean): SlaData | null {
  const [data, setData] = useState<SlaData | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    (async () => {
      try {
        const [{ projects }, targets] = await Promise.all([projectsRepo.closedWork(SLA_WINDOW * 2), slaRepo.targets()]);
        const blocked = await slaRepo.blocked(projects.map((p) => p.jiraKey));
        if (live) setData({ closed: projects, targets, blocked });
      } catch {
        if (live) setData({ closed: [], targets: {}, blocked: {} });
      }
    })();
    return () => { live = false; };
  }, [enabled]);
  return data;
}

/** SLA health for one person's finished tickets (by assignee), or everyone's when `assigneeId` is omitted. */
export function healthFor(data: SlaData, today: string, assigneeId?: string): SlaHealth {
  const list = assigneeId ? data.closed.filter((p) => p.assigneeId === assigneeId) : data.closed;
  return slaHealth(list, data.targets, data.blocked, today, SLA_WINDOW);
}

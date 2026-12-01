"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMe } from "@/hooks/useMe";
import { teamRepo } from "@/lib/data";
import type { Person } from "@/lib/types";
import { MyDay } from "./MyDay";
import { TeamDay, ViewPicker } from "./TeamDay";

/** My Day. Team leads also get a picker to open one creative's work or the whole team's. Everyone else just gets their own day. */
export function MyDayHome() {
  const me = useMe();
  const router = useRouter();
  // Requesters have no day plan; their home is My briefs.
  const requester = me?.role === "requester";
  useEffect(() => { if (requester) router.replace("/briefs"); }, [requester, router]);
  const lead = !!me?.isLead;
  const [view, setView] = useState("me");
  const [members, setMembers] = useState<Person[]>([]);

  useEffect(() => {
    if (!lead) return;
    teamRepo.members().then(setMembers).catch(() => setMembers([]));
  }, [lead]);

  if (requester) return <p className="p-8 text-sm text-muted">Taking you to My briefs…</p>;
  const picker = lead ? <ViewPicker value={view} members={members} onChange={setView} /> : null;
  if (lead && view !== "me") return <TeamDay person={view} members={members} picker={picker} onPick={setView} />;
  return <MyDay headerExtra={picker} />;
}

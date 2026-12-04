"use client";

import { useEffect, useState } from "react";
import { isJira } from "@/lib/data/mode";
import { isPreview } from "@/lib/data/preview";

export type OnlineUser = { id: string; name: string; initials: string; role: "creative" | "requester" };

const DEMO: OnlineUser[] = [
  { id: "u-avery", name: "Avery Chen", initials: "AC", role: "creative" },
  { id: "u-sam", name: "Sam Okafor", initials: "SO", role: "creative" },
  { id: "u-riley", name: "Riley Brooks", initials: "RB", role: "requester" },
];
const EVERY_MS = 30_000;

/** Who has the Hub open right now, refreshed every 30 seconds while this tab is showing. Empty when you aren't allowed to see it. */
export function usePresence(): OnlineUser[] {
  const [people, setPeople] = useState<OnlineUser[]>(isJira ? [] : DEMO);
  useEffect(() => {
    if (!isJira || isPreview()) return;
    let alive = true;
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/presence", { method: "POST", cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((b) => { if (alive && Array.isArray(b?.online)) setPeople(b.online); })
        .catch(() => {});
    };
    beat();
    const t = setInterval(beat, EVERY_MS);
    document.addEventListener("visibilitychange", beat);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", beat); };
  }, []);
  return people;
}

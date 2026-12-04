"use client";

import { Avatar } from "@/components/review/Avatar";
import { useMe } from "@/hooks/useMe";
import { usePresence } from "@/hooks/usePresence";

// Each person keeps one colour, picked from their id, so the same face looks the same on every screen.
const TONES = ["bg-bad-fg", "bg-info-fg", "bg-warn-fg", "bg-brand-dark", "bg-n-700", "bg-brand"];
const toneFor = (id: string) => TONES[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];
const SHOWN = 5;

/** Overlapping pictures of everyone who has the Hub open right now, in the top bar. */
export function PresenceStack() {
  const people = usePresence();
  const me = useMe();
  if (people.length === 0) return null;
  const shown = people.slice(0, SHOWN);
  const extra = people.length - shown.length;
  const label = `${people.length} ${people.length === 1 ? "person is" : "people are"} here now: ${people.map((p) => (p.id === me?.id ? `${p.name} (you)` : p.name)).join(", ")}`;
  return (
    <div role="group" aria-label={label} className="flex items-center -space-x-2">
      {shown.map((p) => (
        <span key={p.id} title={p.id === me?.id ? `${p.name} (you)` : p.name} className="inline-flex rounded-round ring-2 ring-white">
          <Avatar user={p} size={32} tone={toneFor(p.id)} />
        </span>
      ))}
      {extra > 0 && <span title={people.slice(SHOWN).map((p) => p.name).join(", ")} className="inline-flex h-8 w-8 items-center justify-center rounded-round bg-n-150 text-xs font-bold text-n-800 ring-2 ring-white">+{extra}</span>}
    </div>
  );
}

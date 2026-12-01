"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Logo } from "@/components/ui/Logo";

// Set NEXT_PUBLIC_MOVED_TO (for example https://studio-hub-gules.vercel.app) on the old deployment only.
// While it is set, every page is covered by this notice and there is no way to close it.
const MOVED_TO = (process.env.NEXT_PUBLIC_MOVED_TO ?? "").replace(/\/+$/, "");
const subscribe = () => () => {};

export function MovedNotice() {
  // The server renders nothing and the browser fills in the same page on the new address, so a link lands where you were.
  const here = useSyncExternalStore(subscribe, () => location.pathname + location.search + location.hash, () => null);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!MOVED_TO) return;
    link.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Nothing behind the notice can be reached by keyboard: Tab stays on the one link, Escape does nothing.
    const keys = (e: KeyboardEvent) => { if (e.key === "Tab" || e.key === "Escape") { e.preventDefault(); link.current?.focus(); } };
    document.addEventListener("keydown", keys, true);
    return () => { document.removeEventListener("keydown", keys, true); document.body.style.overflow = prev; };
  }, [here]);

  if (!MOVED_TO || here === null) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center overflow-y-auto bg-n-1000/60 p-4 backdrop-blur-sm">
      <div role="alertdialog" aria-modal="true" aria-labelledby="moved-title" aria-describedby="moved-body" className="w-full max-w-md rounded-loose border border-line bg-white p-8 text-center shadow-xl">
        <Logo size={48} className="mx-auto mb-4 shadow-md" />
        <h2 id="moved-title" className="text-xl font-bold">The Brand Creative Hub has moved</h2>
        <p id="moved-body" className="mt-2 text-sm text-muted">
          The Hub now lives at <b className="text-ink">{MOVED_TO.replace(/^https?:\/\//, "")}</b>. This address is no longer in use, so please switch over and update your bookmarks.
        </p>
        <a ref={link} href={`${MOVED_TO}${here}`} className="btn btn-lg btn-primary mt-6 w-full">Go to the new Hub</a>
      </div>
    </div>
  );
}

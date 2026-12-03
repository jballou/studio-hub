"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { isPreview, setPreview } from "@/lib/data/preview";

const subscribe = () => () => {};

/** Shown on every page while an admin is viewing the Hub as a requester with sample data. */
export function PreviewBanner() {
  const on = useSyncExternalStore(subscribe, isPreview, () => false);
  const [test, setTest] = useState<"idle" | "busy" | "sent" | "off">("idle");
  if (!on) return null;
  // Sends a real desktop banner to this browser, so a Mac or PC can be checked without waiting for a real event.
  const sendTest = async () => {
    setTest("busy");
    try {
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration("/") : undefined;
      const subscribed = !!(await reg?.pushManager.getSubscription()) && Notification.permission === "granted";
      if (!subscribed) { setTest("off"); return; }
      const r = await fetch("/api/push/test", { method: "POST" });
      const b = await r.json().catch(() => ({}));
      setTest(b.sent > 0 ? "sent" : "off");
    } catch { setTest("off"); }
    setTimeout(() => setTest("idle"), 6000);
  };
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-round border border-line bg-n-1000 py-2 pl-4 pr-2 text-sm text-n-50 shadow-xl">
      <Icon name="eye" size={16} />
      <span className="min-w-0">Viewing as a requester, with sample data</span>
      <button onClick={sendTest} disabled={test === "busy"} className="btn btn-sm btn-secondary shrink-0"><Icon name="bell" size={16} /> Test notification</button>
      {test === "sent" && <span className="shrink-0 text-xs">Sent. Look for the banner.</span>}
      {test === "off" && <span className="shrink-0 text-xs">Not on yet. <Link href="/account#notifications" className="underline">Turn it on in Account</Link>.</span>}
      <button onClick={() => setPreview(false)} className="btn btn-sm btn-secondary shrink-0">Exit preview</button>
    </div>
  );
}

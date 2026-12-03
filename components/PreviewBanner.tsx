"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { isPreview, setPreview } from "@/lib/data/preview";

const subscribe = () => () => {};

/** Shown on every page while an admin is viewing the Hub as a requester with sample data. */
export function PreviewBanner() {
  const on = useSyncExternalStore(subscribe, isPreview, () => false);
  const [test, setTest] = useState<"idle" | "busy" | "shown" | "error" | "none" | "off">("idle");
  if (!on) return null;
  // Sends a real desktop banner to this browser, so a Mac or PC can be checked without waiting for a real event.
  const sendTest = async () => {
    setTest("busy");
    try {
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration("/") : undefined;
      const subscribed = !!(await reg?.pushManager.getSubscription()) && Notification.permission === "granted";
      if (!subscribed) { setTest("off"); return; }
      // The service worker reports back once the browser has handed the banner to the operating system.
      const arrived = new Promise<"shown" | "error" | "none">((resolve) => {
        const on = (e: MessageEvent) => { if (e.data?.tag === "test" && (e.data.type === "hub-push-shown" || e.data.type === "hub-push-error")) { navigator.serviceWorker.removeEventListener("message", on); resolve(e.data.type === "hub-push-shown" ? "shown" : "error"); } };
        navigator.serviceWorker.addEventListener("message", on);
        // Messages from the service worker are held back until this is called when listening with addEventListener.
        navigator.serviceWorker.startMessages();
        setTimeout(() => { navigator.serviceWorker.removeEventListener("message", on); resolve("none"); }, 10_000);
      });
      const r = await fetch("/api/push/test", { method: "POST" });
      const b = await r.json().catch(() => ({}));
      if (!(b.sent > 0)) { setTest("off"); return; }
      setTest(await arrived);
    } catch { setTest("off"); }
    setTimeout(() => setTest("idle"), 15_000);
  };
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-loose border border-line bg-n-1000 py-2 pl-4 pr-2 text-sm text-n-50 shadow-xl">
      <Icon name="eye" size={16} />
      <span className="min-w-0 whitespace-nowrap">Viewing as a requester, with sample data</span>
      <button onClick={sendTest} disabled={test === "busy"} className="btn btn-sm btn-secondary shrink-0"><Icon name="bell" size={16} /> Test notification</button>
      {test === "shown" && <span className="shrink-0 text-xs">Your browser got it and passed it to the system. If there&apos;s no banner, check System Settings → Notifications for this browser, and turn off Focus.</span>}
      {test === "none" && <span className="shrink-0 text-xs">Sent, but this browser never received it. A network filter or VPN may be blocking push.</span>}
      {test === "error" && <span className="shrink-0 text-xs">Your browser refused to show it. Check this site&apos;s notification permission.</span>}
      {test === "off" && <span className="shrink-0 text-xs">Not on yet. <Link href="/account#notifications" className="underline">Turn it on in Account</Link>.</span>}
      <button onClick={() => setPreview(false)} className="btn btn-sm btn-secondary shrink-0">Exit preview</button>
    </div>
  );
}

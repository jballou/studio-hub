"use client";

import { useState } from "react";

export type TestState = "idle" | "busy" | "shown" | "error" | "none" | "off";

/** What each result means, in words an admin can act on. Empty while idle or busy. */
export const TEST_MESSAGES: Record<TestState, string> = {
  idle: "",
  busy: "",
  shown: "Your browser got it and passed it to the system. If there's no banner, check System Settings → Notifications for this browser, and turn off Focus.",
  none: "Sent, but this browser never received it. A network filter or VPN may be blocking push.",
  error: "Your browser refused to show it. Check this site's notification permission.",
  off: "Desktop notifications aren't on in this browser yet. Turn them on in Account → Notifications first.",
};

/** Sends a real desktop banner to this browser and reports whether the browser got it. */
export function useTestNotification() {
  const [state, setState] = useState<TestState>("idle");
  const run = async () => {
    setState("busy");
    let result: TestState = "off";
    try {
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration("/") : undefined;
      const subscribed = !!(await reg?.pushManager.getSubscription()) && Notification.permission === "granted";
      if (subscribed) {
        // The service worker reports back once the browser has handed the banner to the operating system.
        const arrived = new Promise<"shown" | "error" | "none">((resolve) => {
          const on = (e: MessageEvent) => { if (String(e.data?.tag ?? "").startsWith("test-") && (e.data.type === "hub-push-shown" || e.data.type === "hub-push-error")) { navigator.serviceWorker.removeEventListener("message", on); resolve(e.data.type === "hub-push-shown" ? "shown" : "error"); } };
          navigator.serviceWorker.addEventListener("message", on);
          // Messages from the service worker are held back until this is called when listening with addEventListener.
          navigator.serviceWorker.startMessages();
          setTimeout(() => { navigator.serviceWorker.removeEventListener("message", on); resolve("none"); }, 10_000);
        });
        const r = await fetch("/api/push/test", { method: "POST" });
        const b = await r.json().catch(() => ({}));
        result = b.sent > 0 ? await arrived : "off";
      }
    } catch { result = "off"; }
    setState(result);
    setTimeout(() => setState("idle"), 20_000);
  };
  return { state, run };
}

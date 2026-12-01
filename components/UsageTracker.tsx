"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isJira } from "@/lib/data/mode";
import { isPreview } from "@/lib/data/preview";

const SESSION_KEY = "hub-session";

function send(body: unknown) {
  try {
    const data = JSON.stringify(body);
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/usage", new Blob([data], { type: "application/json" })))) {
      fetch("/api/usage", { method: "POST", headers: { "Content-Type": "application/json" }, body: data, keepalive: true }).catch(() => {});
    }
  } catch { /* counting must never get in the way */ }
}

/**
 * Counts page views and the time a page is actually on screen, for the Analytics > DAM usage tab. It sends the page path and
 * a number of seconds, nothing typed or shown on the page. Time stops while the tab is hidden.
 */
export function UsageTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!isJira || isPreview() || /^\/(signin|welcome)/.test(pathname)) return;
    let counted = false;
    let shown = document.visibilityState === "visible";
    let since = performance.now();
    let acc = 0;
    const flush = () => {
      if (shown) { acc += performance.now() - since; since = performance.now(); }
      if (counted && acc < 1000) return;
      let session = false;
      try { if (!sessionStorage.getItem(SESSION_KEY)) { sessionStorage.setItem(SESSION_KEY, "1"); session = true; } } catch { /* private window */ }
      send({ path: pathname, ms: Math.round(acc), view: !counted, session });
      counted = true;
      acc = 0;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") { flush(); shown = false; }
      else { shown = true; since = performance.now(); }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { document.removeEventListener("visibilitychange", onVisibility); flush(); };
  }, [pathname]);
  return null;
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { isJira } from "@/lib/data";

type Server = { configured: boolean; publicKey: string | null; prefs: { blocks: boolean; review: boolean }; devices: number };

const toKey = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function json(url: string, method: string, body?: unknown): Promise<Server> {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Something went wrong.");
  return r.json();
}

/** Turns on real desktop banners (Mac and Windows) for this browser, and chooses what they are for. */
export function DesktopNotifications() {
  const [server, setServer] = useState<Server | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [can, setCan] = useState(true);

  const refresh = useCallback(async () => {
    const s = await json("/api/push", "GET");
    setServer(s);
    setCan(supported());
    if (supported()) {
      const reg = await navigator.serviceWorker.getRegistration("/");
      setOn(!!(await reg?.pushManager.getSubscription()) && Notification.permission === "granted");
    }
  }, []);
  // Asks the server and the browser what is already on, so this has to set state after the page has drawn.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => { if (isJira) refresh().catch(() => {}); }, [refresh]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (!isJira) return <p className="mt-4 text-sm text-muted">Desktop notifications work on the live site, not in the demo.</p>;
  if (!server) return null;
  if (!can) return <p className="mt-4 text-sm text-muted">This browser can&apos;t show desktop notifications. Chrome, Edge, Firefox and Safari 16.4 or later can; on a Mac, Safari needs the Hub added to the Dock first.</p>;
  if (!server.configured) return <p className="mt-4 text-sm text-muted">Desktop notifications aren&apos;t set up on this site yet. Ask an admin.</p>;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setNote(null);
    try { await fn(); } catch (e) { setNote(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  const turnOn = () => run(async () => {
    if (!server?.publicKey) throw new Error("Not set up yet.");
    const perm = await Notification.requestPermission();
    if (perm !== "granted") throw new Error(perm === "denied" ? "Notifications are blocked for this site. Allow them in your browser's site settings, then try again." : "Permission wasn't given.");
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(server.publicKey) }));
    await json("/api/push", "POST", { subscription: sub.toJSON() });
    await refresh();
  });
  const turnOff = () => run(async () => {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { await json("/api/push", "DELETE", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    await refresh();
  });
  const pref = (k: "blocks" | "review", v: boolean) => run(async () => { setServer(await json("/api/push", "PUT", { [k]: v })); });
  const test = () => run(async () => {
    const r = await fetch("/api/push/test", { method: "POST" });
    const b = await r.json().catch(() => ({}));
    setNote(b.sent > 0 ? "Sent. It should appear in a moment." : "Nothing was sent. Turn it off and on again for this browser.");
  });

  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="font-bold">Desktop notifications</p>
          <p className="text-sm text-muted">Banners on your Mac or PC, even when the Hub isn&apos;t open. Your browser has to be running. This applies to this browser only.</p>
        </div>
        {on
          ? <button onClick={turnOff} disabled={busy} className="btn btn-md btn-secondary">Turn off</button>
          : <button onClick={turnOn} disabled={busy || !server} className="btn btn-md btn-primary"><Icon name="bell" size={16} /> Turn on</button>}
      </div>
      {on && server && (
        <div className="mt-4 space-y-2">
          <label className="flex items-center gap-4 text-sm font-medium">
            <input type="checkbox" checked={server.prefs.blocks} disabled={busy} onChange={(e) => pref("blocks", e.target.checked)} className="h-4 w-4 accent-brand" />
            Projects blocked on you, and blocks you set being cleared
          </label>
          <label className="flex items-center gap-4 text-sm font-medium">
            <input type="checkbox" checked={server.prefs.review} disabled={busy} onChange={(e) => pref("review", e.target.checked)} className="h-4 w-4 accent-brand" />
            Review requests, new versions, approvals and change requests
          </label>
          <button onClick={test} disabled={busy} className="btn btn-md btn-secondary mt-2">Send a test</button>
        </div>
      )}
      <p role="status" className={`mt-2 min-h-6 text-sm ${note && !note.startsWith("Sent") ? "text-bad-fg" : "text-muted"}`}>{note ?? ""}</p>
    </div>
  );
}

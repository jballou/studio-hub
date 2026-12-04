// Desktop (Web Push) notifications: one small document per person holding their browsers' subscriptions and their choices.
import * as webpush from "web-push";
import type { AppNotification } from "@/lib/types";
import { notificationHref, notificationText } from "@/lib/notifyText";
import { readDoc, updateDoc } from "./doc";

export type PushPrefs = { /** someone blocks a ticket on you, or a block you set is cleared */ blocks: boolean; /** review requests, new versions, approvals, change requests */ review: boolean };
type Sub = { endpoint: string; keys: { p256dh: string; auth: string }; at: string };
type Doc = { subs: Sub[]; prefs: PushPrefs };
const empty = (): Doc => ({ subs: [], prefs: { blocks: true, review: true } });
const name = (accountId: string) => `push-${accountId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80)}`;
const MAX_SUBS = 8;

export const pushConfigured = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
let ready = false;
function setup(): boolean {
  if (!pushConfigured()) return false;
  if (!ready) { webpush.setVapidDetails("mailto:noreply@example.com", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!); ready = true; }
  return true;
}

export async function pushState(accountId: string): Promise<{ prefs: PushPrefs; devices: number }> {
  const { data } = await readDoc(name(accountId), empty);
  return { prefs: { ...empty().prefs, ...data.prefs }, devices: data.subs.length };
}

export async function addSubscription(accountId: string, sub: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }): Promise<void> {
  const endpoint = String(sub.endpoint ?? ""), p256dh = String(sub.keys?.p256dh ?? ""), auth = String(sub.keys?.auth ?? "");
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) throw new Error("That isn't a valid subscription.");
  await updateDoc(name(accountId), empty, (d) => {
    d.subs = [{ endpoint, keys: { p256dh, auth }, at: new Date().toISOString() }, ...d.subs.filter((x) => x.endpoint !== endpoint)].slice(0, MAX_SUBS);
    return { data: d, result: undefined };
  });
}

export async function removeSubscription(accountId: string, endpoint: string): Promise<void> {
  await updateDoc(name(accountId), empty, (d) => { d.subs = d.subs.filter((x) => x.endpoint !== endpoint); return { data: d, result: undefined }; });
}

export async function setPrefs(accountId: string, p: Partial<PushPrefs>): Promise<PushPrefs> {
  return updateDoc(name(accountId), empty, (d) => {
    d.prefs = { ...empty().prefs, ...d.prefs, ...(typeof p.blocks === "boolean" ? { blocks: p.blocks } : {}), ...(typeof p.review === "boolean" ? { review: p.review } : {}) };
    return { data: d, result: d.prefs };
  });
}

export type PushMessage = { title: string; body: string; url: string; tag: string; /** the picture beside the banner; the Hub icon when left out */ icon?: string };

/** Sends to every browser each person has turned on. Never throws: a missed desktop banner must not fail the action behind it. Dead subscriptions are removed. */
export async function sendPush(accountIds: string[], msg: PushMessage, category: keyof PushPrefs | null): Promise<number> {
  if (!setup()) return 0;
  let sent = 0;
  await Promise.all([...new Set(accountIds.filter(Boolean))].map(async (id) => {
    try {
      const { data } = await readDoc(name(id), empty);
      if (data.subs.length === 0 || (category && data.prefs && data.prefs[category] === false)) return;
      const dead: string[] = [];
      await Promise.all(data.subs.map(async (s) => {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(msg), { TTL: 86_400, urgency: "normal" }); sent++; }
        catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) dead.push(s.endpoint); }
      }));
      if (dead.length) await updateDoc(name(id), empty, (d) => { d.subs = d.subs.filter((x) => !dead.includes(x.endpoint)); return { data: d, result: undefined }; });
    } catch { /* ignore */ }
  }));
  return sent;
}

/** The desktop version of an in-app notification. */
export function pushForNotification(n: Omit<AppNotification, "id" | "createdAt" | "readAt">): { msg: PushMessage; category: keyof PushPrefs } {
  const t = notificationText(n);
  const body = `${t.who} ${t.what}${n.detail ? `. ${n.detail}` : ""}`;
  const title = n.kind === "blocked" ? "Waiting on you" : n.kind === "unblocked" ? "Block cleared" : n.kind === "jira-comment" ? "New comment" : "Creative Hub";
  return { msg: { title, body, url: notificationHref(n), tag: n.key, icon: `/brand/notify/${n.kind}.png` }, category: n.kind === "blocked" || n.kind === "unblocked" ? "blocks" : "review" };
}

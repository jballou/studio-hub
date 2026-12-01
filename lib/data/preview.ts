// "View as a requester": an admin can look at the Hub the way a requester sees it, with made-up data, without a requester account.
// It is a setting of this browser only. It changes what the pages show, never what the server allows.
import type { Me } from "@/hooks/useMe";

const KEY = "hub-preview-requester";

export function isPreview(): boolean {
  try { return typeof window !== "undefined" && localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function setPreview(on: boolean) {
  try { if (on) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* private window */ }
  // A fresh load, so every page and every cached request starts over in the new mode.
  window.location.assign(on ? "/projects" : "/account");
}

/** The made-up person shown while previewing. Matches a requester in the demo data. */
export const PREVIEW_ME: Me = { id: "u-riley", name: "Riley Brooks", email: "riley.brooks@example.com", role: "requester", isAdmin: false, isLead: false };

/** Picks the real repository or the demo one each time a method is called, so switching preview on or off needs no rebuild. */
export function switchRepo<T extends object>(real: T, demo: T): T {
  return new Proxy(real, {
    get(_, key) {
      const target = (isPreview() ? demo : real) as Record<PropertyKey, unknown>;
      const v = target[key];
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  });
}

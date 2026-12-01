import { isJira } from "./mode";
import { switchRepo } from "./preview";

export type Draft = { id: string; kind: string; title: string; answers: Record<string, unknown>; updatedAt: string };

export interface DraftsRepo {
  list(): Promise<Draft[]>;
  get(id: string): Promise<Draft | null>;
  save(d: { id?: string; kind: string; title: string; answers: Record<string, unknown> }): Promise<Draft>;
  remove(id: string): Promise<void>;
}

/** Where each kind of draft reopens. */
export const DRAFT_ROUTES: Record<string, string> = { "brief-wizard-draft-v1": "/projects/new", "illustration-request-draft-v1": "/projects/new/illustration" };
export const draftHref = (d: Pick<Draft, "id" | "kind">) => `${DRAFT_ROUTES[d.kind] ?? "/projects/new"}?draft=${encodeURIComponent(d.id)}`;

const changed = () => typeof window !== "undefined" && window.dispatchEvent(new Event("drafts-changed"));

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json" } });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status}).`);
  return body as T;
}

const jiraDrafts: DraftsRepo = {
  async list() { return (await call<{ drafts: Draft[] }>("/api/drafts")).drafts; },
  async get(id) { return (await jiraDrafts.list()).find((d) => d.id === id) ?? null; },
  async save(d) { const out = await call<{ draft: Draft }>("/api/drafts", { method: "PUT", body: JSON.stringify(d) }); changed(); return out.draft; },
  async remove(id) { await call(`/api/drafts?id=${encodeURIComponent(id)}`, { method: "DELETE" }); changed(); },
};

// Demo mode keeps drafts in this browser.
const LS = "drafts-demo-v1";
const read = (): Draft[] => { try { return JSON.parse(localStorage.getItem(LS) ?? "[]"); } catch { return []; } };
const write = (items: Draft[]) => { try { localStorage.setItem(LS, JSON.stringify(items)); } catch { /* private window */ } changed(); };
const demoDrafts: DraftsRepo = {
  async list() { return read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); },
  async get(id) { return read().find((d) => d.id === id) ?? null; },
  async save(d) {
    const draft: Draft = { id: d.id ?? crypto.randomUUID(), kind: d.kind, title: d.title || "Untitled brief", answers: d.answers, updatedAt: new Date().toISOString() };
    write([draft, ...read().filter((x) => x.id !== draft.id)].slice(0, 25));
    return draft;
  },
  async remove(id) { write(read().filter((d) => d.id !== id)); },
};

export const draftsRepo: DraftsRepo = isJira ? switchRepo(jiraDrafts, demoDrafts) : demoDrafts;

import { createHash } from "node:crypto";
import { readDoc, updateDoc } from "./doc";

/** A brief someone started and saved without submitting. `kind` says which form it belongs to (so it reopens in the right one). */
export type Draft = { id: string; kind: string; title: string; answers: Record<string, unknown>; updatedAt: string };
type DraftsDoc = { items: Draft[] };
const empty = (): DraftsDoc => ({ items: [] });
const MAX = 25;
const MAX_BYTES = 60_000;
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;

// One small document per person, named by a hash of their account id.
const docName = (accountId: string) => `drafts-${createHash("sha256").update(accountId).digest("hex").slice(0, 24)}`;

export async function listDrafts(accountId: string): Promise<Draft[]> {
  return (await readDoc(docName(accountId), empty)).data.items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveDraft(accountId: string, d: { id?: string; kind: string; title: string; answers: unknown }): Promise<Draft> {
  if (!/^[a-z0-9-]{3,60}$/i.test(d.kind)) throw new Error("bad kind");
  if (!d.answers || typeof d.answers !== "object" || Array.isArray(d.answers)) throw new Error("bad answers");
  if (JSON.stringify(d.answers).length > MAX_BYTES) throw new Error("too big");
  const id = d.id && ID_RE.test(d.id) ? d.id : crypto.randomUUID();
  const draft: Draft = { id, kind: d.kind, title: (d.title || "Untitled brief").slice(0, 200), answers: d.answers as Record<string, unknown>, updatedAt: new Date().toISOString() };
  await updateDoc(docName(accountId), empty, (doc) => ({ data: { items: [draft, ...doc.items.filter((x) => x.id !== id)].slice(0, MAX) }, result: undefined }));
  return draft;
}

export async function deleteDraft(accountId: string, id: string): Promise<void> {
  await updateDoc(docName(accountId), empty, (doc) => ({ data: { items: doc.items.filter((x) => x.id !== id) }, result: undefined }));
}

import { upload } from "@vercel/blob/client";
import { MAX_BLOB_UPLOAD_BYTES, MAX_UPLOAD_BYTES, mimeOf, safeUploadName } from "@/lib/media";

let blobInfo: Promise<{ available: boolean; maxBytes: number }> | null = null;
/** Asks the Hub once per page load whether large uploads go to Vercel Blob. */
function blobAvailable() {
  blobInfo ??= fetch("/api/review/blob-upload", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { available: false, maxBytes: MAX_UPLOAD_BYTES }))
    .catch(() => ({ available: false, maxBytes: MAX_UPLOAD_BYTES }));
  return blobInfo;
}

/**
 * Sends a file and returns the URL reviewers will open. With Vercel Blob connected the browser uploads straight to Blob
 * (in parallel parts for big files); otherwise it falls back to the Hub's own small-file store.
 * `onProgress` gets 0..1. Throws an Error with a plain message; aborting through `signal` throws an AbortError.
 */
export async function uploadReviewFile(file: File, onProgress: (p: number) => void, signal: AbortSignal): Promise<{ url: string }> {
  const info = await blobAvailable();
  if (!info.available) {
    if (file.size > MAX_UPLOAD_BYTES) throw new Error(`that's ${(file.size / 1e6).toFixed(0)} MB and uploads are limited to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB right now. For bigger videos, share a Google Drive or Figma link instead.`);
    return uploadSmall(file, onProgress, signal);
  }
  if (file.size > info.maxBytes) throw new Error(`that's ${(file.size / 1e6).toFixed(0)} MB and uploads are limited to ${Math.round(info.maxBytes / 1024 / 1024)} MB. For bigger videos, share a Google Drive or Figma link instead.`);
  const id = crypto.randomUUID();
  const name = safeUploadName(file.name);
  await upload(`review/${id}/${name}`, file, {
    access: "private",
    handleUploadUrl: "/api/review/blob-upload",
    contentType: mimeOf(file) || undefined,
    multipart: file.size > 20 * 1024 * 1024,
    abortSignal: signal,
    onUploadProgress: ({ percentage }) => onProgress(Math.min(1, percentage / 100)),
  });
  return { url: `/api/review/file/b/${id}/${encodeURIComponent(name)}` };
}

/** The original path, kept for deployments without Blob: 512 KB pieces into the Hub's database, up to 25 MB. */
async function uploadSmall(file: File, onProgress: (p: number) => void, signal: AbortSignal): Promise<{ url: string }> {
  const api = async (url: string, init: RequestInit) => {
    const res = await fetch(url, { ...init, signal, cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? `Upload failed (${res.status}).`);
    return body;
  };
  const meta = await api("/api/review/files", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, type: mimeOf(file), size: file.size }) });
  const sent = new Array<number>(meta.chunks).fill(0);
  const report = () => onProgress(Math.min(1, sent.reduce((a, b) => a + b, 0) / file.size));
  let next = 0;
  const worker = async () => {
    for (;;) {
      const i = next++;
      if (i >= meta.chunks) return;
      const part = file.slice(i * meta.chunkBytes, (i + 1) * meta.chunkBytes);
      for (let attempt = 0; ; attempt++) {
        try {
          await api(`/api/review/files/${meta.id}?i=${i}`, { method: "PUT", body: part });
          break;
        } catch (e) {
          if (signal.aborted || attempt >= 2) throw e;
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
      sent[i] = part.size;
      report();
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, meta.chunks) }, worker));
  return api(`/api/review/files/${meta.id}`, { method: "POST" });
}

export { MAX_BLOB_UPLOAD_BYTES };

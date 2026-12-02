import { get } from "@vercel/blob";
import { errorResponse, jiraSession } from "@/lib/jira/session";
import { fileInfo, filesAvailable, streamRange } from "@/lib/store/files";

const PART_RE = /^[A-Za-z0-9._ ()+-]{1,160}$/;

/** Streams an uploaded review file to a signed-in person. Passes Range through so video and audio can seek. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    await jiraSession(req);
    const parts = (await params).path.map((p) => decodeURIComponent(p));
    // /b/<uuid>/<name>: a file uploaded straight to Vercel Blob.
    if (parts.length === 3 && parts[0] === "b") {
      if (!/^[0-9a-f-]{36}$/.test(parts[1]) || !PART_RE.test(parts[2]) || parts[2] === "." || parts[2] === "..") return Response.json({ error: "Not found." }, { status: 404 });
      return serveFromBlob(`review/${parts[1]}/${parts[2]}`, req.headers.get("range"));
    }
    if (parts.length !== 2 || !parts.every((p) => PART_RE.test(p) && p !== "." && p !== "..")) return Response.json({ error: "Not found." }, { status: 404 });
    const range = req.headers.get("range");
    if (filesAvailable()) return serveFromRedis(parts[0], range);
    return Response.json({ error: "File storage isn't set up." }, { status: 503 });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Uploaded files kept in Redis: answers Range requests so audio and video can seek. */
async function serveFromRedis(id: string, range: string | null): Promise<Response> {
  const meta = await fileInfo(id);
  if (!meta || !meta.complete) return Response.json({ error: "Not found." }, { status: 404 });
  const h = new Headers({ "Content-Type": meta.type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, meta.size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), meta.size - 1) : meta.size - 1;
    if (start > end || start >= meta.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${meta.size}` } });
    h.set("Content-Range", `bytes ${start}-${end}/${meta.size}`);
    h.set("Content-Length", String(end - start + 1));
    return new Response(streamRange(meta, start, end), { status: 206, headers: h });
  }
  h.set("Content-Length", String(meta.size));
  return new Response(streamRange(meta, 0, meta.size - 1), { status: 200, headers: h });
}

/**
 * A file kept in the private Blob store, streamed to a signed-in person. Range is passed to Blob so video and audio can seek;
 * if Blob answers with the whole file instead, that is sent as it is and the player still works (it just seeks by downloading).
 */
async function serveFromBlob(pathname: string, range: string | null): Promise<Response> {
  const r = await get(pathname, { access: "private", ...(range ? { headers: { Range: range } } : {}) });
  if (!r || r.statusCode !== 200) return Response.json({ error: "Not found." }, { status: 404 });
  const h = new Headers({ "Content-Type": r.blob.contentType, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
  const part = r.headers.get("content-range");
  const length = r.headers.get("content-length");
  if (length) h.set("Content-Length", length);
  if (part) { h.set("Content-Range", part); return new Response(r.stream, { status: 206, headers: h }); }
  return new Response(r.stream, { status: 200, headers: h });
}

import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { errorResponse, jiraSession } from "@/lib/jira/session";
import { MAX_BLOB_UPLOAD_BYTES, UPLOAD_CONTENT_TYPES } from "@/lib/media";
import { AdminError } from "@/lib/store/users";

const PATH_RE = /^review\/[0-9a-f-]{36}\/[A-Za-z0-9._ ()+-]{1,160}$/;
const available = () => !!process.env.BLOB_READ_WRITE_TOKEN;

/** GET  Whether big uploads go to Vercel Blob here, and the biggest file allowed. The upload form asks once before sending a file. */
export async function GET(req: Request) {
  try {
    await jiraSession(req);
    return Response.json({ available: available(), maxBytes: MAX_BLOB_UPLOAD_BYTES });
  } catch (e) {
    return errorResponse(e);
  }
}

/**
 * POST  The browser asks for permission to upload one file straight to Vercel Blob (the Hub never carries the bytes, so size
 * isn't limited by the 4.5 MB request cap). Only the creative team may upload; the name, type and size are fixed here.
 * Blob also calls this route when an upload finishes; that call carries Blob's own signature, not a sign-in cookie.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as HandleUploadBody | null;
    if (!body || typeof body !== "object") throw new AdminError(400, "That upload request wasn't readable.");
    let by = "";
    if (body.type === "blob.generate-client-token") {
      const s = await jiraSession(req);
      if (s.role !== "creative") throw new AdminError(403, "Only the creative team can submit designs for feedback.");
      if (!available()) return Response.json({ error: "File storage isn't set up for large uploads.", code: "no-blob" }, { status: 503 });
      by = s.accountId;
    }
    const out = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname) => {
        if (!PATH_RE.test(pathname)) throw new AdminError(400, "That file name can't be used.");
        return { allowedContentTypes: UPLOAD_CONTENT_TYPES, maximumSizeInBytes: MAX_BLOB_UPLOAD_BYTES, addRandomSuffix: false, allowOverwrite: false, tokenPayload: JSON.stringify({ by }) };
      },
    });
    return Response.json(out);
  } catch (e) {
    // The Blob library reports a refused file (wrong type, too large) as a plain Error; show its words.
    if (e instanceof Error && !(e instanceof AdminError) && /content type|too large|pathname|not allowed|exceeds/i.test(e.message)) return Response.json({ error: e.message }, { status: 400 });
    return errorResponse(e);
  }
}

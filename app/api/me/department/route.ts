import { errorResponse, jiraSession } from "@/lib/jira/session";
import { setDepartment } from "@/lib/store/users";

/** PUT { department }  Your own department (empty clears it). It only groups the usage numbers. */
export async function PUT(req: Request) {
  try {
    const s = await jiraSession(req);
    const b = await req.json().catch(() => ({}));
    return Response.json({ department: await setDepartment(s.email, String(b.department ?? "")) });
  } catch (e) {
    return errorResponse(e);
  }
}

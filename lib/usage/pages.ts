// Page paths in the usage numbers are grouped, so "/projects/MKTGCRTV-12" and "/projects/MKTGCRTV-40" count as one page.

const SEG_KEY = /^[A-Za-z][A-Za-z0-9]*-\d+$/;
const SEG_ID = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{20,}|[0-9a-f]{16,}|\d+|[A-Za-z0-9_-]{20,})$/i;

export function normalizePath(raw: string): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.length > 200) return null;
  const clean = raw.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (/^\/(api|_next|signin|welcome)(\/|$)/.test(clean)) return null;
  const parts = clean.split("/").slice(0, 6).map((s) => (SEG_KEY.test(s) ? ":key" : SEG_ID.test(s) ? ":id" : s.slice(0, 40).toLowerCase()));
  return parts.join("/") || "/";
}

const LABELS: Record<string, string> = {
  "/": "Home",
  "/my-day": "My Day",
  "/projects": "Projects",
  "/projects/:key": "A project",
  "/projects/new": "New project",
  "/intake": "Intake",
  "/team": "Team",
  "/reports": "Reports",
  "/calendar": "Calendar",
  "/review": "Review",
  "/review/:id": "Review workspace",
  "/blocking": "Waiting on you",
  "/briefs": "My briefs",
  "/brand": "Brand library",
  "/brand/logos": "Logos",
  "/brand/type": "Type",
  "/brand/colors": "Color",
  "/brand/photos": "Photos",
  "/brand/illustrations": "Illustrations",
  "/brand/icons": "Icons",
  "/analytics": "Analytics: You",
  "/analytics/team": "Analytics: Team",
  "/analytics/dam": "Analytics: DAM usage",
  "/account": "Account",
  "/submit": "Submit for feedback",
};

export function pageLabel(path: string): string {
  if (LABELS[path]) return LABELS[path];
  if (path.startsWith("/admin")) return `Preferences${path === "/admin" ? "" : `: ${path.split("/")[2]}`}`;
  return path;
}

/** The library a download came from, read from the page it happened on. */
export function sectionOf(path: string): "logos" | "icons" | "type" | "colors" | "other" {
  if (path.startsWith("/brand/logos")) return "logos";
  if (path.startsWith("/brand/icons")) return "icons";
  if (path.startsWith("/brand/type")) return "type";
  if (path.startsWith("/brand/colors")) return "colors";
  return "other";
}

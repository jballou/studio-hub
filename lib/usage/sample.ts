import type { UsageReport } from "@/lib/store/usage";

/** Made-up numbers for demo mode, so the dashboard has something to show without the live store. Stable, not random. */
export function sampleUsage(range: number, outside = false): UsageReport {
  const r = sampleAll(range);
  if (!outside) return r;
  // Roughly 40% of the sample activity is the creative team; leaving them out trims every count.
  const f = (n: number) => Math.round(n * 0.6);
  return {
    ...r,
    days: r.days.map((d) => ({ ...d, sessions: f(d.sessions), views: f(d.views), downloads: f(d.downloads), people: f(d.people) })),
    totals: { ...r.totals, sessions: f(r.totals.sessions), views: f(r.totals.views), downloads: f(r.totals.downloads), people: f(r.totals.people), searches: f(r.totals.searches) },
    pages: r.pages.map((p) => ({ ...p, views: f(p.views) })),
    assets: r.assets.map((a) => ({ ...a, n: f(a.n) })),
    searches: r.searches.map((q) => ({ ...q, n: f(q.n), none: f(q.none) })),
    departments: r.departments.filter((d) => d.name !== "Brand Creative").map((d) => ({ ...d, people: f(d.people), sessions: f(d.sessions), views: f(d.views), downloads: f(d.downloads) })),
  };
}

function sampleAll(range: number): UsageReport {
  const days = Array.from({ length: range }, (_, i) => {
    const day = new Date(Date.now() - (range - 1 - i) * 86_400_000);
    const weekend = day.getDay() % 6 === 0;
    const wave = 1 + Math.sin(i / 2.2) * 0.3;
    const sessions = Math.round((weekend ? 6 : 34) * wave);
    return { day: day.toISOString().slice(0, 10), sessions, views: sessions * 6, downloads: Math.round(sessions * 0.7 * (1 + Math.cos(i / 3) * 0.4)), people: Math.round(sessions * 0.7) };
  });
  const sum = (k: "sessions" | "views" | "downloads") => days.reduce((a, d) => a + d[k], 0);
  return {
    available: true,
    days,
    totals: { sessions: sum("sessions"), views: sum("views"), downloads: sum("downloads"), people: 58, searches: Math.round(sum("sessions") * 0.9), avgSeconds: 74 },
    pages: [["/brand/photos", 0.2, 96], ["/my-day", 0.18, 120], ["/brand/logos", 0.14, 64], ["/projects", 0.12, 88], ["/brand/icons", 0.1, 52], ["/brand/illustrations", 0.08, 70], ["/intake", 0.05, 45], ["/brand/colors", 0.04, 38], ["/analytics", 0.03, 80]].map(([path, share, s]) => ({ path: path as string, views: Math.round(sum("views") * (share as number)), avgSeconds: s as number })),
    assets: [["logos:SurveyMonkey wordmark", "SurveyMonkey wordmark", "logos", 86], ["icons:cloud", "cloud", "icons", 61], ["logos:Monkey mark", "Monkey mark", "logos", 54], ["icons:chart", "chart", "icons", 47], ["icons:lock", "lock", "icons", 33], ["logos:Wordmark, white", "Wordmark, white", "logos", 28], ["icons:people", "people", "icons", 22], ["colors:Green 600", "Green 600", "colors", 15]].map(([key, name, kind, n]) => ({ key: key as string, name: name as string, kind: kind as string, n: n as number })),
    searches: [["team collaboration", 31, 0], ["office", 24, 0], ["sunset", 17, 6], ["remote work", 14, 0], ["handshake", 11, 9], ["dashboard", 9, 0]].map(([q, n, none]) => ({ q: q as string, n: n as number, none: none as number })),
    departments: [["Marketing / Comms", 14, 0.3], ["Product", 11, 0.2], ["Brand Creative", 9, 0.17], ["Sales", 6, 0.1], ["Customer Success", 5, 0.05], ["Not set", 18, 0.18]].map(([name, people, share]) => ({ name: name as string, people: people as number, sessions: Math.round(sum("sessions") * (share as number)), views: Math.round(sum("views") * (share as number)), downloads: Math.round(sum("downloads") * (share as number)), avgSeconds: 60 + Math.round((share as number) * 100) })),
  };
}

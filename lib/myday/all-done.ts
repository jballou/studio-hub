/**
 * What the Reminders card says once every event on today's calendar is over. Fridays get their own lines:
 * before noon "No Friday meetings!", from noon on a send-off for the weekend. Other days alternate between two
 * lines by date, so the message doesn't change while someone watches the page.
 */
export function allDoneMessage(nowMs: number, timeZone?: string): string {
  const d = new Date(nowMs);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hour12: false, day: "numeric" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const hour = Number(get("hour")) % 24;
  if (get("weekday") === "Fri") return hour < 12 ? "🍾 No Friday meetings!" : "🍾 Have a great weekend";
  return Number(get("day")) % 2 === 0 ? "🎉 Nothing else on the calendar today" : "🥳 Free for the rest of the day";
}

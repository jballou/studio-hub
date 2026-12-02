// Run: node --test scripts/sla.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { slaHealth, turnaroundDays } from "../lib/sla.ts";

const p = (key: string, type: string, start: string, end: string) => ({ jiraKey: key, type, startDate: start, submittedAt: start, resolvedAt: end }) as never;

test("turnaround runs from the start date to the finish date", () => {
  assert.equal(turnaroundDays({ startDate: "2026-11-01", submittedAt: "2026-10-20", resolvedAt: "2026-11-06" }), 5);
});
test("without a start date it counts from when the ticket was submitted", () => {
  assert.equal(turnaroundDays({ startDate: "", submittedAt: "2026-11-01", resolvedAt: "2026-11-04" }), 3);
});
test("days spent blocked don't count", () => {
  assert.equal(turnaroundDays({ startDate: "2026-11-01", submittedAt: "2026-11-01", resolvedAt: "2026-11-11" }, 6), 4);
  assert.equal(turnaroundDays({ startDate: "2026-11-01", submittedAt: "2026-11-01", resolvedAt: "2026-11-03" }, 9), 0);
});
test("a ticket that ran long only because it was blocked still counts as within target", () => {
  const h = slaHealth([p("A-1", "Graphic", "2026-11-01", "2026-11-12")], {}, { "A-1": 7 }, "2026-11-30");
  assert.equal(h.score, 100);
  assert.equal(h.pausedDays, 7);
});
test("score is the share of finished tickets within their target, by type", () => {
  const closed = [p("A-1", "Graphic", "2026-11-01", "2026-11-05"), p("A-2", "Graphic", "2026-11-01", "2026-11-15"), p("A-3", "Video", "2026-11-01", "2026-11-09")];
  const h = slaHealth(closed, {}, {}, "2026-11-30");
  assert.equal(h.n, 3);
  assert.equal(h.within, 2);
  assert.equal(h.score, 67);
  assert.equal(h.byType.find((t) => t.type === "Graphic")?.within, 1);
});
test("targets set by an admin replace the defaults", () => {
  const h = slaHealth([p("A-1", "Graphic", "2026-11-01", "2026-11-09")], { Graphic: 10 }, {}, "2026-11-30");
  assert.equal(h.score, 100);
});
test("trend compares with the window before, and needs enough tickets in both", () => {
  const recent = ["A", "B", "C"].map((k, i) => p(`R-${i}`, "Graphic", "2026-11-01", "2026-11-04"));
  const older = ["A", "B", "C", "D"].map((k, i) => p(`O-${i}`, "Graphic", "2026-07-01", i < 2 ? "2026-07-04" : "2026-07-20"));
  const h = slaHealth([...recent, ...older], {}, {}, "2026-11-30", 90);
  assert.equal(h.score, 100);
  assert.equal(h.trend, 50);
  assert.equal(slaHealth(recent, {}, {}, "2026-11-30", 90).trend, null);
});
test("nothing finished gives no score", () => {
  assert.equal(slaHealth([], {}, {}, "2026-11-30").score, null);
});

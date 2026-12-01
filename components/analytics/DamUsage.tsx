"use client";

import { useEffect, useMemo, useState } from "react";
import { Callout } from "@/components/ui/Tag";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LogoLoader } from "@/components/ui/LogoLoader";
import { LoadingImg } from "@/components/ui/LoadingImg";
import { TrendChart } from "@/components/analytics/TrendChart";
import { isJira } from "@/lib/data/mode";
import { DEPT_NONE } from "@/lib/usage/shared";
import { pageLabel } from "@/lib/usage/pages";
import { sampleUsage } from "@/lib/usage/sample";
import type { UsageReport } from "@/lib/store/usage";

const OUTSIDE_KEY = "dam-usage-outside-creative-v1";
const RANGES = [{ id: 7, label: "Last 7 days" }, { id: 30, label: "Last 30 days" }, { id: 90, label: "Last 90 days" }] as const;
const KIND_ICON: Record<string, IconName> = { photos: "image", illustrations: "image", logos: "image", icons: "image", type: "image", colors: "palette" };
const KIND_LABEL: Record<string, string> = { photos: "Photo", illustrations: "Illustration", logos: "Logo", icons: "Icon", type: "Type", colors: "Color" };

const time = (s: number | null) => (s === null ? "–" : s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`);
const n0 = (n: number) => n.toLocaleString();

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex h-full flex-col items-start card p-4">
      <div className="text-sm font-bold">{label}</div>
      <div className="mt-2 text-3xl font-bold tabular-nums">{value}</div>
      <div className="mt-2 text-xs text-muted">{note}</div>
    </div>
  );
}

function Share({ value, max }: { value: number; max: number }) {
  return <div className="h-2 w-full min-w-16 rounded-round bg-n-150" aria-hidden="true"><div className="h-2 rounded-round bg-brand" style={{ width: `${max ? Math.max(4, (value / max) * 100) : 0}%` }} /></div>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-loose border border-dashed border-control p-8 text-center text-sm text-muted">{children}</p>;
}

/** Which assets get downloaded, which pages get used, and by whom. Counts only: no names, no personal history. */
export function DamUsage() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<UsageReport | null>(null);
  const [error, setError] = useState("");
  const [outside, setOutside] = useState(false);

  useEffect(() => {
    try { if (localStorage.getItem(OUTSIDE_KEY) === "1") setOutside(true); } catch { /* storage unavailable */ } // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  const toggleOutside = () => { const next = !outside; setOutside(next); try { localStorage.setItem(OUTSIDE_KEY, next ? "1" : "0"); } catch { /* storage unavailable */ } };

  useEffect(() => {
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(null);
    if (!isJira) { setData(sampleUsage(days, outside)); return; }
    fetch(`/api/usage?days=${days}${outside ? "&exclude=creative" : ""}`, { cache: "no-store" })
      .then(async (r) => { const b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(b.error ?? `Couldn't load usage (${r.status}).`); return b as UsageReport; })
      .then((b) => { if (live) { setData(b); setError(""); } })
      .catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [days, outside]);

  const maxDl = data?.assets[0]?.n ?? 0;
  const maxViews = data?.pages[0]?.views ?? 0;
  const maxDept = data?.departments[0]?.views ?? 0;
  const unset = data?.departments.find((d) => d.name === DEPT_NONE);
  const missed = useMemo(() => (data?.searches ?? []).filter((s) => s.none > 0).sort((a, b) => b.none - a.none).slice(0, 8), [data]);

  return (
    <main className="page">
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <p className="min-w-0 flex-1 text-sm text-muted">What people download and use in the Hub. Counts only; nothing is tied to a person.</p>
        <button onClick={toggleOutside} aria-pressed={outside} className="chip" title="Leave the creative team and admins out of every number on this page">
          <Icon name={outside ? "check" : "usersRound"} size={14} /> Exclude creative team
        </button>
        <label className="sr-only" htmlFor="dam-range">Period</label>
        <select id="dam-range" value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-tight border border-control bg-white px-4 py-2 text-sm">
          {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </div>

      {outside && <p className="mb-4 text-xs text-muted">Showing people outside the creative team only. This view started counting when it was added, so earlier days are empty.</p>}
      {!isJira && <div className="mb-4"><Callout tone="info" icon="alert">This is sample data. The live Hub shows real counts.</Callout></div>}
      {error && <div className="mb-4"><Callout tone="bad" icon="alert">{error}</Callout></div>}
      {!data && !error && <div className="flex justify-center py-24 text-brand"><LogoLoader size={96} label="Loading usage" /></div>}
      {data && !data.available && <Callout tone="warn" icon="alert">Usage counting needs the Redis store, which this deployment doesn&apos;t have.</Callout>}

      {data?.available && (
        <>
          {data.totals.views === 0 && data.totals.downloads === 0 && <div className="mb-4"><Callout tone="info" icon="alert">Nothing counted yet. Counting started when this page shipped, so the numbers build up from here.</Callout></div>}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <Tile label="Sessions" value={n0(data.totals.sessions)} note="Visits to the Hub" />
            <Tile label="People" value={n0(data.totals.people)} note="Opened at least one page" />
            <Tile label="Page views" value={n0(data.totals.views)} note={`About ${data.totals.people ? (data.totals.views / data.totals.people).toFixed(1) : "0"} per person`} />
            <Tile label="Time on a page" value={time(data.totals.avgSeconds)} note="Average, while the page is open" />
            <Tile label="Downloads" value={n0(data.totals.downloads)} note={`${n0(data.totals.searches)} library searches`} />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <TrendChart title="Sessions per day" unit="sessions" points={data.days.map((d) => ({ day: d.day, value: d.sessions }))} />
            <TrendChart title="Downloads per day" unit="downloads" color="var(--color-n-650)" points={data.days.map((d) => ({ day: d.day, value: d.downloads }))} />
          </div>

          <section className="mt-8" aria-labelledby="top-dl">
            <h2 id="top-dl" className="mb-4 text-lg font-bold">Most downloaded assets</h2>
            {data.assets.length === 0 ? <Empty>No downloads in this period.</Empty> : (
              <ol className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
                {data.assets.slice(0, 12).map((a, i) => {
                  const id = a.key.slice(a.kind.length + 1);
                  const pic = a.kind === "photos" || a.kind === "illustrations";
                  return (
                    <li key={a.key} className="card overflow-hidden">
                      <div className="relative aspect-[4/3] bg-n-150">
                        {pic && isJira ? <LoadingImg src={`/api/brand/drive/file/${id}?kind=${a.kind}&mode=thumb&s=320`} eager={i < 6} className="h-full w-full object-cover" /> : (
                          <div className="flex h-full items-center justify-center text-n-650"><Icon name={KIND_ICON[a.kind] ?? "image"} size={32} /></div>
                        )}
                        <span className="absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-round bg-white px-2 text-xs font-bold tabular-nums shadow-sm">{i + 1}</span>
                      </div>
                      <div className="p-4">
                        <p className="truncate text-sm font-bold" title={a.name}>{a.name}</p>
                        <p className="text-xs text-muted">{KIND_LABEL[a.kind] ?? a.kind} · {n0(a.n)} {a.n === 1 ? "download" : "downloads"}</p>
                        <div className="mt-2"><Share value={a.n} max={maxDl} /></div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <div className="mt-8 grid gap-6 xl:grid-cols-2">
            <section aria-labelledby="top-pages">
              <h2 id="top-pages" className="mb-4 text-lg font-bold">Top pages</h2>
              {data.pages.length === 0 ? <Empty>No page views in this period.</Empty> : (
                <div className="card overflow-x-auto">
                  <table className="w-full min-w-[28rem] text-left text-sm">
                    <thead className="border-b border-line bg-n-100 text-xs font-bold text-muted"><tr><th scope="col" className="p-4">Page</th><th scope="col" className="p-4">Views</th><th scope="col" className="whitespace-nowrap p-4">Avg time</th></tr></thead>
                    <tbody>
                      {data.pages.map((p) => (
                        <tr key={p.path} className="border-b border-line last:border-b-0">
                          <th scope="row" className="p-4 font-medium"><div className="truncate">{pageLabel(p.path)}</div><div className="mt-2 max-w-48"><Share value={p.views} max={maxViews} /></div></th>
                          <td className="p-4 tabular-nums">{n0(p.views)}</td>
                          <td className="whitespace-nowrap p-4 tabular-nums">{time(p.avgSeconds)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section aria-labelledby="by-dept">
              <h2 id="by-dept" className="mb-4 text-lg font-bold">By department</h2>
              {data.departments.length === 0 ? <Empty>No activity in this period.</Empty> : (
                <div className="card overflow-x-auto">
                  <table className="w-full min-w-[32rem] text-left text-sm">
                    <thead className="border-b border-line bg-n-100 text-xs font-bold text-muted"><tr><th scope="col" className="p-4">Department</th><th scope="col" className="p-4">People</th><th scope="col" className="p-4">Sessions</th><th scope="col" className="p-4">Views</th><th scope="col" className="p-4">Downloads</th><th scope="col" className="whitespace-nowrap p-4">Avg time</th></tr></thead>
                    <tbody>
                      {data.departments.map((d) => (
                        <tr key={d.name} className="border-b border-line last:border-b-0">
                          <th scope="row" className="p-4 font-medium"><div className="truncate">{d.name}</div><div className="mt-2 max-w-40"><Share value={d.views} max={maxDept} /></div></th>
                          <td className="p-4 tabular-nums">{n0(d.people)}</td>
                          <td className="p-4 tabular-nums">{n0(d.sessions)}</td>
                          <td className="p-4 tabular-nums">{n0(d.views)}</td>
                          <td className="p-4 tabular-nums">{n0(d.downloads)}</td>
                          <td className="whitespace-nowrap p-4 tabular-nums">{time(d.avgSeconds)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {unset && data.totals.people > 0 && <p className="mt-2 text-xs text-muted">{unset.people} of {data.totals.people} {data.totals.people === 1 ? "person has" : "people have"} not set a department yet. Everyone can set theirs in Account.</p>}
            </section>
          </div>

          <div className="mt-8 grid gap-6 xl:grid-cols-2">
            <section aria-labelledby="top-q">
              <h2 id="top-q" className="mb-4 text-lg font-bold">What people search for</h2>
              {data.searches.length === 0 ? <Empty>No library searches in this period.</Empty> : (
                <ol className="card divide-y divide-line">
                  {data.searches.slice(0, 10).map((s) => <li key={s.q} className="flex items-center gap-4 p-4 text-sm"><span className="min-w-0 flex-1 truncate font-medium">{s.q}</span><span className="tabular-nums text-muted">{n0(s.n)}</span></li>)}
                </ol>
              )}
            </section>
            <section aria-labelledby="miss-q">
              <h2 id="miss-q" className="mb-4 text-lg font-bold">Searches that found nothing</h2>
              {missed.length === 0 ? <Empty>Every search found something.</Empty> : (
                <>
                  <ol className="card divide-y divide-line">
                    {missed.map((s) => <li key={s.q} className="flex items-center gap-4 p-4 text-sm"><span className="min-w-0 flex-1 truncate font-medium">{s.q}</span><span className="tabular-nums text-muted">{n0(s.none)}×</span></li>)}
                  </ol>
                  <p className="mt-2 text-xs text-muted">Good candidates for new photos or illustrations.</p>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}

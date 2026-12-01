"use client";

export type TrendPoint = { day: string; value: number };

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Daily bars. The total and the busiest day are written out beside the chart, so the bars are never the only signal. */
export function TrendChart({ title, unit, points, color = "var(--color-brand)" }: { title: string; unit: string; points: TrendPoint[]; color?: string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const total = points.reduce((a, p) => a + p.value, 0);
  const peak = points.reduce((a, p) => (p.value > a.value ? p : a), points[0] ?? { day: "", value: 0 });
  const W = 600, H = 120, gap = 2;
  const bw = points.length ? Math.max(2, (W - gap * (points.length - 1)) / points.length) : 0;
  return (
    <figure className="card h-full p-4">
      <figcaption className="flex flex-wrap items-baseline gap-x-4 gap-y-0">
        <span className="text-sm font-bold">{title}</span>
        <span className="text-xs text-muted">{total.toLocaleString()} {unit} in all{total > 0 && peak.value > 0 ? ` · busiest ${fmtDay(peak.day)} (${peak.value.toLocaleString()})` : ""}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-32 w-full" role="img" aria-label={`${title}: ${total} ${unit} over ${points.length} days`} preserveAspectRatio="none">
        <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} stroke="var(--color-n-300)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => {
          const h = p.value > 0 ? Math.max(2, (p.value / max) * (H - 4)) : 0;
          return <rect key={p.day} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx="1.5" fill={color}><title>{`${fmtDay(p.day)}: ${p.value} ${unit}`}</title></rect>;
        })}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden="true">
        <span>{points[0] ? fmtDay(points[0].day) : ""}</span>
        <span>{points.length ? fmtDay(points[points.length - 1].day) : ""}</span>
      </div>
    </figure>
  );
}

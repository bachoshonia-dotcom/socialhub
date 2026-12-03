"use client";
import { useEffect, useMemo, useRef, useState } from "react";

type Point = { day: string; value: number };

const H = 200, PAD = { top: 14, right: 8, bottom: 26, left: 34 };
const fmtDay = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Clean axis ticks: 0 and 3–4 round steps (1, 2, 5 × 10ⁿ). */
function ticks(max: number) {
  max = Math.max(max, 4); // small counts shouldn't fill the whole plot
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const stepI = Math.max(1, step);
  const out: number[] = [];
  for (let v = 0; v <= max + stepI * 0.001; v += stepI) out.push(v);
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + stepI);
  return out;
}

/**
 * Single-series daily column chart (no legend — the title names the series).
 * Thin columns with a 4px rounded top, recessive hairline grid, hover tooltip on a full-height hit target,
 * and a table view so the numbers never depend on the picture.
 */
export function DailyChart({ title, subtitle, points, unit }: { title: string; subtitle: string; points: Point[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  // draw at the real pixel width so axis text stays 10–11px on phones (no viewBox scaling)
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [table]);
  const max = Math.max(0, ...points.map((p) => p.value));
  const t = useMemo(() => ticks(max), [max]);
  const top = t[t.length - 1];
  const innerW = W - PAD.left - PAD.right, innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / Math.max(1, points.length);
  const bw = Math.min(24, Math.max(3, slot - 2)); // 2px surface gap between neighbours
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const total = points.reduce((s, p) => s + p.value, 0);
  const last = points[points.length - 1];

  return (
    <section className="card card-static p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold">{title}</h3>
          <p className="text-xs text-muted-foreground">{subtitle} · <span className="font-semibold text-foreground">{total.toLocaleString()}</span> total</p>
        </div>
        <button onClick={() => setTable((v) => !v)} className="shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-secondary" aria-pressed={table}>
          {table ? "Show chart" : "View as table"}
        </button>
      </div>

      {table ? (
        <div className="max-h-[220px] overflow-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2 font-medium">Day</th><th className="px-3 py-2 text-right font-medium">{unit}</th></tr></thead>
            <tbody>{[...points].reverse().map((p) => <tr key={p.day} className="border-t"><td className="px-3 py-1.5">{fmtDay(p.day)}</td><td className="px-3 py-1.5 text-right tabular-nums">{p.value.toLocaleString()}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div ref={wrap} className="relative" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img" aria-label={`${title}: ${total} over ${points.length} days`}>
            {t.map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
                <text x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">{v.toLocaleString()}</text>
              </g>
            ))}
            {points.map((p, i) => {
              const cx = PAD.left + slot * i + slot / 2;
              const h = Math.max(0, y(0) - y(p.value));
              const r = Math.min(4, h, bw / 2);
              const x0 = cx - bw / 2, y0 = y(0) - h;
              // rounded data-end, square at the baseline
              const d = h <= 0 ? "" : `M${x0},${y(0)} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${y(0)} Z`;
              return (
                <g key={p.day}>
                  {hover === i && <rect x={cx - slot / 2} y={PAD.top} width={slot} height={innerH} className="fill-secondary" />}
                  {d && <path d={d} className={hover === null || hover === i ? "fill-[#1877F2] dark:fill-[#4B9BFF]" : "fill-[#1877F2]/45 dark:fill-[#4B9BFF]/45"} />}
                  {/* hit target: the whole column slot, taller than the mark */}
                  <rect x={cx - slot / 2} y={PAD.top} width={slot} height={innerH + PAD.bottom} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
                </g>
              );
            })}
            {/* x labels: first, middle, last */}
            {[0, Math.floor(points.length / 2), points.length - 1].filter((i, k, a) => points[i] && a.indexOf(i) === k).map((i) => (
              <text key={i} x={PAD.left + slot * i + slot / 2} y={H - 8} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} className="fill-muted-foreground text-[10px]">{fmtDay(points[i].day)}</text>
            ))}
            {/* direct label on the latest column only */}
            {last && hover === null && last.value > 0 && (
              <text x={PAD.left + slot * (points.length - 1) + slot / 2} y={y(last.value) - 6} textAnchor="end" className="fill-foreground text-[11px] font-semibold tabular-nums">{last.value} today</text>
            )}
          </svg>
          {hover !== null && points[hover] && (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl border bg-card px-3 py-2 text-xs shadow-lift"
              style={{ left: `${Math.min(88, Math.max(12, ((PAD.left + slot * hover + slot / 2) / W) * 100))}%` }}
            >
              <p className="text-muted-foreground">{fmtDay(points[hover].day)}</p>
              <p className="flex items-center gap-1.5 font-semibold"><span className="h-2 w-2 rounded-full bg-[#1877F2] dark:bg-[#4B9BFF]" />{points[hover].value.toLocaleString()} {unit.toLowerCase()}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

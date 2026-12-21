import DrawOnView from '@/components/ui/DrawOnView.tsx';
import { useState, type MouseEvent } from 'react';
import { shortDate } from '@/lib/format.ts';
import type { ChartPoint, ChartSpec } from '@shared/types.ts';
import { SERIES } from './CustomChart.store.ts';
import { fmt, unitOf } from './CustomChart.utils.ts';
import DataTable from './DataTable.tsx';

// The drawing's size and its margins (left, right, top, bottom).
const W = 640;
const H = 240;
const L = 44;
const R = 16;
const T = 16;
const B = 28;

type LineProps = { spec: ChartSpec; points: ChartPoint[] };

// A value over time. Hovering shows the value of the nearest day.
export default function Line({ spec, points }: LineProps) {
  const [hover, setHover] = useState<number | null>(null);
  const values = points.map((p) => p.value ?? 0);
  const top = Math.max(1, ...values);
  const step = Math.max(1, Math.ceil(top / 4));
  const yMax = step * Math.ceil(top / step);
  const X = (i: number) =>
    points.length === 1 ? (L + W - R) / 2 : L + (i / (points.length - 1)) * (W - L - R);
  const Y = (v: number) => H - B - (v / yMax) * (H - T - B);
  const path = values
    .map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`)
    .join(' ');
  const ticks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step);
  const labels = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const anchorOf = (i: number) =>
    points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle';

  const handleMove = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    setHover(
      Math.min(
        points.length - 1,
        Math.max(0, Math.round(((x - L) / (W - L - R)) * (points.length - 1)))
      )
    );
  };
  const at = hover === null || hover >= points.length ? null : points[hover];

  return (
    <DrawOnView>
      <small className="muted">
        {at
          ? `${shortDate(at.date)}: ${fmt(at.value)} ${unitOf(spec)}`
          : `${unitOf(spec)}${spec.cumulative ? ' (מצטבר)' : ''}`}
      </small>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="burnup"
        direction="ltr"
        role="img"
        aria-label={spec.title}
        onMouseMove={handleMove}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
              {v}
            </text>
          </g>
        ))}
        <path
          className="drawnline"
          pathLength="1"
          d={path}
          fill="none"
          stroke={SERIES[0]}
          strokeWidth="2"
        />
        {points.length === 1 && <circle cx={X(0)} cy={Y(values[0])} r="4" fill={SERIES[0]} />}
        {at && (
          <g>
            <line
              x1={X(hover)}
              x2={X(hover)}
              y1={T}
              y2={H - B}
              stroke="var(--muted)"
              strokeDasharray="3 4"
            />
            <circle
              cx={X(hover)}
              cy={Y(values[hover])}
              r="4"
              fill={SERIES[0]}
              stroke="var(--panel)"
              strokeWidth="2"
            />
          </g>
        )}
        {labels.map((i) => (
          <text
            key={i}
            x={X(i)}
            y={H - 8}
            textAnchor={anchorOf(i)}
            fontSize="11"
            fill="var(--muted)"
          >
            {shortDate(points[i].date)}
          </text>
        ))}
      </svg>
      <DataTable
        head={['תאריך', unitOf(spec)]}
        rows={points.map((p) => [shortDate(p.date), fmt(p.value)])}
      />
    </DrawOnView>
  );
}

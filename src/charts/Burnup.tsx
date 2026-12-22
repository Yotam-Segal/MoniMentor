import { shortDate } from '@/lib/format.ts';
import type { BurnupPoint, ISODate } from '@shared/types.ts';
import { STATUS_COLOR } from './status.ts';

// The drawing's size and its margins (left, right, top, bottom).
const W = 640;
const H = 250;
const L = 40;
const R = 14;
const T = 14;
const B = 30;

const ms = (d: ISODate): number => new Date(`${d}T12:00:00`).getTime();

// A sprint's burn-up: its scope and what was done over time, against the ideal line to the target date.
export default function Burnup({
  data,
  start,
  target,
  today,
}: {
  data: BurnupPoint[];
  start: ISODate;
  target: ISODate;
  today: ISODate;
}) {
  const end = Math.max(ms(target), ms(today));
  const x0 = ms(start);
  const finalScope = data.length ? data[data.length - 1].scope : 0;
  const yMax = Math.max(5, Math.ceil((finalScope * 1.1) / 5) * 5);
  const X = (t: number) => L + ((t - x0) / (end - x0)) * (W - L - R);
  const Y = (v: number) => H - B - (v / yMax) * (H - T - B);
  const line = (key: 'scope' | 'done') =>
    data
      .map((p, i) => `${i ? 'L' : 'M'}${X(ms(p.date)).toFixed(1)},${Y(p[key]).toFixed(1)}`)
      .join(' ');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(yMax * f));
  const dates = [start, ms(today) > x0 ? today : '', target];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="burnup"
      direction="ltr"
      role="img"
      aria-label="גרף Burn-up של הספרינט"
    >
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeWidth="1" />
          <text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
            {v}
          </text>
        </g>
      ))}
      {/* ideal: from 0 at start to the current scope at the target date */}
      <line
        x1={X(x0)}
        y1={Y(0)}
        x2={X(ms(target))}
        y2={Y(finalScope)}
        stroke="var(--muted)"
        strokeDasharray="5 5"
        strokeWidth="1.5"
      />
      <path
        className="drawnline"
        pathLength="1"
        d={line('scope')}
        fill="none"
        stroke="var(--warn)"
        strokeWidth="2"
      />
      <path
        className="drawnline"
        pathLength="1"
        d={line('done')}
        fill="none"
        stroke={STATUS_COLOR.Done}
        strokeWidth="2.5"
      />
      {ms(today) >= x0 && (
        <>
          <line
            x1={X(ms(today))}
            x2={X(ms(today))}
            y1={T}
            y2={H - B}
            stroke="var(--accent)"
            strokeDasharray="3 4"
          />
          <text x={X(ms(today))} y={T - 2} textAnchor="middle" fontSize="11" fill="var(--accent)">
            היום
          </text>
        </>
      )}
      {dates.map((d, i) => (
        <text
          key={d + i}
          x={X(ms(d))}
          y={H - 10}
          textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
          fontSize="11"
          fill="var(--muted)"
        >
          {d && shortDate(d)}
        </text>
      ))}
    </svg>
  );
}

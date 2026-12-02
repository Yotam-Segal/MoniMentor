import { useState } from 'react';
import { STATUS_COLOR, STATUS_HE } from './charts.jsx';
import { TaskLink, linkTasks } from '../components/projects/TaskLink.jsx';

// Categorical hues for the dark surface, in their fixed order (checked for colour-blind separation).
const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const OTHER = '#6b7591';
const colorOf = (c) => (c.status ? STATUS_COLOR[c.status] : c.slot !== undefined && c.slot < SERIES.length ? SERIES[c.slot] : OTHER);

const fmtDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
const fmt = (v) => (v === null ? '—' : v.toLocaleString('he-IL'));
const UNIT = {
  count: '', points: 'נק׳', avg_days_to_close: 'ימים בממוצע', remaining_points: 'נק׳ שנותרו', remaining_count: 'משימות שנותרו',
  additions: 'שורות שנוספו', deletions: 'שורות שנמחקו', lines_changed: 'שורות ששונו', files: 'קבצים',
};
const unitOf = (spec) => (spec.measure === 'count' ? (spec.source === 'tasks' ? 'משימות' : 'קומיטים') : UNIT[spec.measure]);
const labelOf = (g) => (g.date ? fmtDate(g.label) : g.label);
const Name = ({ item }) => (item.href ? <a href={item.href}>{labelOf(item)}</a> : labelOf(item));
const Empty = () => <p className="muted">אין נתונים שמתאימים לגרף הזה.</p>;

export default function CustomChart({ spec, data }) {
  if (spec.chart === 'stat') {
    return (
      <div className="bignum">
        <b>{fmt(data.value)}</b>
        <span className="muted">{unitOf(spec)}</span>
      </div>
    );
  }
  if (spec.chart === 'line') return data.points.length ? <Line spec={spec} points={data.points} /> : <Empty />;
  if (spec.chart === 'list') return data.rows.length ? <List spec={spec} data={data} /> : <Empty />;
  if (!data.groups.length) return <Empty />;
  return spec.chart === 'donut' ? <Donut spec={spec} groups={data.groups} /> : <Bars spec={spec} groups={data.groups} />;
}

function Bars({ spec, groups }) {
  const max = Math.max(1, ...groups.map((g) => g.value ?? 0));
  const legend = [...new Map(groups.flatMap((g) => g.parts).map((p) => [p.key, p])).values()];
  // One measure is one colour; statuses keep the colours they have everywhere in the app.
  const single = (g) => (g.status ? STATUS_COLOR[g.status] : SERIES[0]);
  return (
    <div className="cbars">
      <small className="muted">{unitOf(spec)}</small>
      {groups.map((g) => (
        <div key={g.key} className="crow">
          <span className="cname"><Name item={g} /></span>
          <span className="ctrack">
            {(g.parts.length ? g.parts : [g]).map((p) => (
              <span
                key={p.key}
                style={{ width: `${((p.value ?? 0) / max) * 100}%`, background: g.parts.length ? colorOf(p) : single(g) }}
                title={`${labelOf(g)}${g.parts.length ? ` · ${p.label}` : ''}: ${fmt(p.value)}`}
              />
            ))}
          </span>
          <span className="cnum">{fmt(g.value)}</span>
        </div>
      ))}
      {legend.length > 0 && (
        <>
          <ul className="legend">
            {legend.map((p) => (
              <li key={p.key}><i style={{ background: colorOf(p) }} />{p.label}</li>
            ))}
          </ul>
          <DataTable
            head={['', ...legend.map((p) => p.label)]}
            rows={groups.map((g) => [labelOf(g), ...legend.map((l) => fmt(g.parts.find((p) => p.key === l.key)?.value ?? 0))])}
          />
        </>
      )}
    </div>
  );
}

function Donut({ spec, groups }) {
  const total = groups.reduce((s, g) => s + g.value, 0);
  const R = 60;
  const C = 2 * Math.PI * R;
  let before = 0;
  return (
    <div className="cdonut">
      <svg viewBox="0 0 160 160" role="img" aria-label={spec.title}>
        {groups.map((g) => {
          const length = (g.value / total) * C;
          const offset = before;
          before += length;
          return (
            <circle
              key={g.key} cx="80" cy="80" r={R} fill="none" stroke={colorOf(g)} strokeWidth="26"
              strokeDasharray={`${Math.max(0.5, length - (groups.length > 1 ? 2 : 0))} ${C}`}
              strokeDashoffset={-offset} transform="rotate(-90 80 80)"
            >
              <title>{`${labelOf(g)}: ${fmt(g.value)} (${Math.round((g.value / total) * 100)}%)`}</title>
            </circle>
          );
        })}
        <text x="80" y="82" textAnchor="middle" fontSize="24" fontWeight="700" fill="var(--text)">{fmt(Math.round(total * 100) / 100)}</text>
        <text x="80" y="100" textAnchor="middle" fontSize="11" fill="var(--muted)">{unitOf(spec)}</text>
      </svg>
      <ul className="legend column">
        {groups.map((g) => (
          <li key={g.key}>
            <i style={{ background: colorOf(g) }} />
            <Name item={g} /> · {fmt(g.value)} ({Math.round((g.value / total) * 100)}%)
          </li>
        ))}
      </ul>
    </div>
  );
}

function Line({ spec, points }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = 240, L = 44, R = 16, T = 16, B = 28;
  const values = points.map((p) => p.value ?? 0);
  const top = Math.max(1, ...values);
  const step = Math.max(1, Math.ceil(top / 4));
  const yMax = step * Math.ceil(top / step);
  const X = (i) => (points.length === 1 ? (L + W - R) / 2 : L + (i / (points.length - 1)) * (W - L - R));
  const Y = (v) => H - B - (v / yMax) * (H - T - B);
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const ticks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step);
  const labels = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(((x - L) / (W - L - R)) * (points.length - 1)))));
  };
  const at = hover === null || hover >= points.length ? null : points[hover];
  return (
    <div>
      <small className="muted">
        {at ? `${fmtDate(at.date)}: ${fmt(at.value)} ${unitOf(spec)}` : `${unitOf(spec)}${spec.cumulative ? ' (מצטבר)' : ''}`}
      </small>
      <svg viewBox={`0 0 ${W} ${H}`} className="burnup" direction="ltr" role="img" aria-label={spec.title} onMouseMove={move} onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{v}</text>
          </g>
        ))}
        <path d={path} fill="none" stroke={SERIES[0]} strokeWidth="2" />
        {points.length === 1 && <circle cx={X(0)} cy={Y(values[0])} r="4" fill={SERIES[0]} />}
        {at && (
          <g>
            <line x1={X(hover)} x2={X(hover)} y1={T} y2={H - B} stroke="var(--muted)" strokeDasharray="3 4" />
            <circle cx={X(hover)} cy={Y(values[hover])} r="4" fill={SERIES[0]} stroke="var(--panel)" strokeWidth="2" />
          </g>
        )}
        {labels.map((i) => (
          <text key={i} x={X(i)} y={H - 8} textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} fontSize="11" fill="var(--muted)">
            {fmtDate(points[i].date)}
          </text>
        ))}
      </svg>
      <DataTable head={['תאריך', unitOf(spec)]} rows={points.map((p) => [fmtDate(p.date), fmt(p.value)])} />
    </div>
  );
}

function List({ spec, data }) {
  const tasks = spec.source === 'tasks';
  return (
    <div className="scrollx">
      <table>
        <thead>
          <tr><th>מפתח</th><th>{tasks ? 'כותרת' : 'קומיט'}</th><th>{tasks ? 'אחראי' : 'כותב'}</th>{tasks ? <><th>סטטוס</th><th>נק׳</th><th>יעד</th></> : <th>תאריך</th>}</tr>
        </thead>
        <tbody>
          {data.rows.map((r) => (
            <tr key={r.hash ?? r.key}>
              <td><TaskLink id={r.key} /></td>
              <td>{linkTasks(r.title)}</td>
              <td>{r.who}</td>
              {tasks ? (
                <>
                  <td><span className={`status ${r.status.replace(' ', '')}`}>{STATUS_HE[r.status]}</span></td>
                  <td>{r.points}</td>
                  <td>{r.due ? fmtDate(r.due) : '—'}</td>
                </>
              ) : (
                <td>{fmtDate(r.date)}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {data.count > data.rows.length && <p className="muted small">מוצגות {data.rows.length} מתוך {data.count}.</p>}
    </div>
  );
}

const DataTable = ({ head, rows }) => (
  <details className="datatable">
    <summary>הצג כטבלה</summary>
    <div className="scrollx">
      <table>
        <thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  </details>
);

import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { ChartGroup, ChartSpec } from '@shared/types.ts';
import { colorOf, fmt, labelOf, unitOf } from './CustomChart.utils.ts';
import ItemName from './ItemName.tsx';

const R = 60;
const C = 2 * Math.PI * R;

type DonutProps = { spec: ChartSpec; groups: ChartGroup[] };

// Shares of a whole, with the total in the middle and a legend with percentages.
export default function Donut({ spec, groups }: DonutProps) {
  const total = groups.reduce((s, g) => s + g.value, 0);
  const percent = (g: ChartGroup) => Math.round((g.value / total) * 100);
  let before = 0;
  return (
    <DrawOnView className="cdonut">
      <svg viewBox="0 0 160 160" role="img" aria-label={spec.title}>
        {groups.map((g) => {
          const length = (g.value / total) * C;
          const offset = before;
          before += length;
          return (
            <circle
              key={g.key}
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke={colorOf(g)}
              strokeWidth="26"
              strokeDasharray={`${Math.max(0.5, length - (groups.length > 1 ? 2 : 0))} ${C}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 80 80)"
            >
              <title>{`${labelOf(g)}: ${fmt(g.value)} (${percent(g)}%)`}</title>
            </circle>
          );
        })}
        <text x="80" y="82" textAnchor="middle" fontSize="24" fontWeight="700" fill="var(--text)">
          {fmt(Math.round(total * 100) / 100)}
        </text>
        <text x="80" y="100" textAnchor="middle" fontSize="11" fill="var(--muted)">
          {unitOf(spec)}
        </text>
      </svg>
      <ul className="legend column">
        {groups.map((g) => (
          <li key={g.key}>
            <i style={{ background: colorOf(g) }} />
            <ItemName item={g} /> · {fmt(g.value)} ({percent(g)}%)
          </li>
        ))}
      </ul>
    </DrawOnView>
  );
}

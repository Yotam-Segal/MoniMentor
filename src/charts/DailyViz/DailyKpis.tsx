import type { DailyStats } from '@shared/types.ts';
import type { ActiveClass, ToggleFilter } from './DailyViz.tsx';
import { kpisOf } from './DailyViz.utils.ts';

type DailyKpisProps = {
  stats: DailyStats;
  active: ActiveClass;
  onToggle: ToggleFilter;
  onClear: () => void;
};

// The numbers at the top; each filters the list, and the first shows everything again.
export default function DailyKpis({ stats, active, onToggle, onClear }: DailyKpisProps) {
  return (
    <div className="stats">
      {kpisOf(stats.prioritized).map((k) => (
        <button
          key={k.id}
          className={`stat kpi ${active(k.id)} ${k.tone && k.value ? k.tone : ''}`}
          onClick={() => (k.test ? onToggle(k.id, k.label, k.test) : onClear())}
        >
          <b>{k.value}</b>
          <span>{k.label}</span>
        </button>
      ))}
      <div className="stat">
        <b>{stats.sprint.workdaysLeft}</b>
        <span>ימי עבודה לסוף {stats.sprint.name}</span>
      </div>
    </div>
  );
}

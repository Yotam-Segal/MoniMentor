import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { SprintPace } from '@shared/types.ts';
import type { ActiveClass, ToggleFilter } from './DailyViz.tsx';
import { PACE_COLOR } from './DailyViz.store.ts';

type PaceCardProps = { projects: SprintPace[]; active: ActiveClass; onToggle: ToggleFilter };

// Each sprint's needed pace against its pace lately; a click shows its tasks.
export default function PaceCard({ projects, active, onToggle }: PaceCardProps) {
  const maxPace = Math.max(
    0.1,
    ...projects.flatMap((p) => [p.requiredPerWorkday, p.recentPerWorkday])
  );
  return (
    <div className="card">
      <h2>קצב מול יעדי הספרינטים (נקודות ליום עבודה)</h2>
      <DrawOnView className="pace">
        {projects.map((p) => (
          <button
            key={p.id}
            className={`pacerow ${active(`j:${p.id}`)}`}
            onClick={() => onToggle(`j:${p.id}`, p.name, (t) => t.projectId === p.id)}
          >
            <span className="pacename">
              <strong>{p.name}</strong>
              <small>
                נותרו {p.remainingPoints} נק׳ · {p.workdaysLeft} ימי עבודה
              </small>
            </span>
            <span className="pacebars">
              <PaceBar
                label="נדרש"
                value={p.requiredPerWorkday}
                max={maxPace}
                color={PACE_COLOR.needed}
              />
              <PaceBar
                label="בפועל"
                value={p.recentPerWorkday}
                max={maxPace}
                color={p.onPace ? PACE_COLOR.onPace : PACE_COLOR.behind}
              />
            </span>
            <span className={`health ${p.onPace ? 'on_track' : 'at_risk'}`}>
              {p.onPace ? 'בקצב' : 'מפגר'}
            </span>
          </button>
        ))}
      </DrawOnView>
    </div>
  );
}

type PaceBarProps = { label: string; value: number; max: number; color: string };

function PaceBar({ label, value, max, color }: PaceBarProps) {
  return (
    <span className="pacebar">
      <small>{label}</small>
      <span className="track">
        <span style={{ width: `${(value / max) * 100}%`, background: color }} />
      </span>
      <small className="num">{value.toFixed(1)}</small>
    </span>
  );
}

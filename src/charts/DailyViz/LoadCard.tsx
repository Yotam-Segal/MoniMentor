import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { PrioritizedTask } from '@shared/types.ts';
import { STATUS_COLOR, STATUS_HE } from '../status.ts';
import type { ActiveClass, ToggleFilter } from './DailyViz.tsx';
import { loadsOf } from './DailyViz.utils.ts';

type LoadCardProps = { tasks: PrioritizedTask[]; active: ActiveClass; onToggle: ToggleFilter };

// Each person's open points as a bar split by status; a click shows their tasks.
export default function LoadCard({ tasks, active, onToggle }: LoadCardProps) {
  const people = loadsOf(tasks);
  const maxLoad = Math.max(1, ...people.map((p) => p.total));
  return (
    <div className="card">
      <h2>עומס לפי אדם (נקודות פתוחות)</h2>
      <DrawOnView className="pbars">
        {people.map((p) => (
          <button
            key={p.id}
            className={`prow vizrow ${active(`p:${p.id}`)}`}
            onClick={() => onToggle(`p:${p.id}`, p.name, (t) => t.assigneeId === p.id)}
          >
            <span className="pname">{p.name}</span>
            <span className="ptrack">
              {p.parts.map((x) => (
                <span
                  key={x.s}
                  title={`${STATUS_HE[x.s]}: ${x.pts} נק׳`}
                  style={{ width: `${(x.pts / maxLoad) * 100}%`, background: STATUS_COLOR[x.s] }}
                />
              ))}
            </span>
            <span className="pnum">{p.total}</span>
          </button>
        ))}
      </DrawOnView>
    </div>
  );
}

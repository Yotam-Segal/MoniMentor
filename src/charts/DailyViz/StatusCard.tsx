import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { PrioritizedTask, TaskStatus } from '@shared/types.ts';
import { STATUS_COLOR, STATUS_HE } from '../status.ts';
import type { ActiveClass } from './DailyViz.tsx';
import { countByStatus } from './DailyViz.utils.ts';

type StatusCardProps = {
  tasks: PrioritizedTask[];
  /** The filter that is on, to thicken its slice. */
  activeId: string | undefined;
  active: ActiveClass;
  onPick: (status: TaskStatus) => void;
};

const R = 52;
const C = 2 * Math.PI * R;

// The open tasks by status: a donut and its legend, both filter the list.
export default function StatusCard({ tasks, activeId, active, onPick }: StatusCardProps) {
  const byStatus = countByStatus(tasks);
  const total = tasks.length;
  let offset = 0;
  return (
    <div className="card">
      <h2>סטטוס המשימות</h2>
      <DrawOnView className="donutwrap">
        <svg
          viewBox="0 0 140 140"
          className="donut"
          role="img"
          aria-label="התפלגות משימות לפי סטטוס"
        >
          {byStatus.map((x) => {
            const len = (x.count / (total || 1)) * C;
            const seg = (
              <circle
                key={x.status}
                className={active(`s:${x.status}`)}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={STATUS_COLOR[x.status]}
                strokeWidth={activeId === `s:${x.status}` ? 26 : 18}
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
                onClick={() => onPick(x.status)}
              >
                <title>{`${STATUS_HE[x.status]}: ${x.count}`}</title>
              </circle>
            );
            offset += len;
            return seg;
          })}
          <text x="70" y="70" textAnchor="middle" fontSize="28" fontWeight="800" fill="var(--text)">
            {total}
          </text>
          <text x="70" y="90" textAnchor="middle" fontSize="11" fill="var(--muted)">
            משימות
          </text>
        </svg>
        <ul className="donutlegend">
          {byStatus.map((x) => (
            <li key={x.status}>
              <button className={active(`s:${x.status}`)} onClick={() => onPick(x.status)}>
                <i style={{ background: STATUS_COLOR[x.status] }} />
                {STATUS_HE[x.status]} · {x.count}
              </button>
            </li>
          ))}
        </ul>
      </DrawOnView>
    </div>
  );
}

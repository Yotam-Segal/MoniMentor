import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { ProjectDetail } from '@shared/types.ts';
import { STATUS_COLOR, STATUS_HE } from './status.ts';

// A sprint's points as one bar split by status, with a legend.
export default function StatusBar({ byStatus }: { byStatus: ProjectDetail['byStatus'] }) {
  const total = byStatus.reduce((s, x) => s + x.points, 0) || 1;
  return (
    <div>
      <DrawOnView className="stackbar" role="img" aria-label="התפלגות נקודות לפי סטטוס">
        {byStatus
          .filter((x) => x.points > 0)
          .map((x) => (
            <span
              key={x.status}
              style={{ width: `${(x.points / total) * 100}%`, background: STATUS_COLOR[x.status] }}
              title={`${STATUS_HE[x.status]}: ${x.points} נק׳`}
            />
          ))}
      </DrawOnView>
      <ul className="legend">
        {byStatus.map((x) => (
          <li key={x.status}>
            <i style={{ background: STATUS_COLOR[x.status] }} />
            {STATUS_HE[x.status]} · {x.tickets} כרטיסים · {x.points} נק׳
          </li>
        ))}
      </ul>
    </div>
  );
}

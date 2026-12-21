import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { ProjectDetail } from '@shared/types.ts';
import { STATUS_COLOR } from './status.ts';

// Each person's closed and open points in a sprint; a row leads to the person.
export default function PeopleBars({ people }: { people: ProjectDetail['people'] }) {
  const max = Math.max(1, ...people.map((p) => p.donePoints + p.openPoints));
  return (
    <DrawOnView className="pbars">
      {people.map((p) => (
        <a key={p.id} className="prow" href={`#/person/${p.id}`}>
          <span className="pname">{p.fullName}</span>
          <span className="ptrack">
            <span
              style={{ width: `${(p.donePoints / max) * 100}%`, background: STATUS_COLOR.Done }}
            />
            <span
              style={{
                width: `${(p.openPoints / max) * 100}%`,
                background: STATUS_COLOR['In Progress'],
              }}
            />
          </span>
          <span className="pnum">
            {p.donePoints}/{p.donePoints + p.openPoints}
          </span>
        </a>
      ))}
      <ul className="legend">
        <li>
          <i style={{ background: STATUS_COLOR.Done }} />
          נסגר
        </li>
        <li>
          <i style={{ background: STATUS_COLOR['In Progress'] }} />
          פתוח
        </li>
      </ul>
    </DrawOnView>
  );
}

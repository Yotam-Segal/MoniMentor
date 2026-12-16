import Card from '@/components/ui/Card.tsx';
import type { IdeaCapacity } from '@shared/types.ts';
import type { DraftTask } from '../IdeaPage.store.ts';

const COLUMNS = ['שם', 'פנוי ביומן', 'משימות פתוחות', 'בתוכנית הזו', 'נשאר'];

type LoadsProps = { tasks: DraftTask[]; capacity: IdeaCapacity | undefined };

// How the new work sits on top of what each chosen person already has in the sprint's time.
export default function Loads({ tasks, capacity }: LoadsProps) {
  const ids = [...new Set(tasks.map((t) => t.assignee).filter(Boolean))];
  if (!ids.length) return null;
  if (!capacity) return <p className="muted small">מחשב זמן פנוי…</p>;
  return (
    <Card title="⚖️ עומס בתקופת הספרינט">
      <div className="scrollx">
        <table>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ids.map((id) => (
              <LoadRow key={id} id={id} tasks={tasks} capacity={capacity} />
            ))}
          </tbody>
        </table>
      </div>
      <small className="muted">
        לפי {capacity.hoursPerPoint} שעות לנקודה. "משימות פתוחות" לא כולל את ה-Backlog.
      </small>
    </Card>
  );
}

// Free hours, minus what is open, minus this plan: what is left (red below zero).
function LoadRow({
  id,
  tasks,
  capacity,
}: {
  id: string;
  tasks: DraftTask[];
  capacity: IdeaCapacity;
}) {
  const p = capacity.people.find((x) => x.id === id);
  if (!p) return null;
  const planned =
    tasks.filter((t) => t.assignee === id).reduce((s, t) => s + Number(t.points), 0) *
    capacity.hoursPerPoint;
  const left =
    p.freeHours === null ? null : Math.round((p.freeHours - p.loadHours - planned) * 10) / 10;
  return (
    <tr>
      <td>{p.fullName}</td>
      <td>{p.freeHours === null ? 'אין יומן' : `${p.freeHours} ש׳`}</td>
      <td>{p.loadHours} ש׳</td>
      <td>{planned} ש׳</td>
      <td>
        {left === null ? (
          '—'
        ) : (
          <span className={`health ${left < 0 ? 'at_risk' : 'on_track'}`}>
            <bdi dir="ltr">{left}</bdi> ש׳
          </span>
        )}
      </td>
    </tr>
  );
}

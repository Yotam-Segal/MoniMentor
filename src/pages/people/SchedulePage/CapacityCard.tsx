import DrawOnView from '@/components/ui/DrawOnView.tsx';
import Card from '@/components/ui/Card.tsx';
import StatusBadge from '@/components/projects/StatusBadge.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import { shortDate } from '@/lib/format.ts';
import type { Capacity } from '@shared/types.ts';
import { CAPACITY_COLUMNS } from './SchedulePage.store.ts';
import { hoursText, loadHealth, loadText } from './SchedulePage.utils.ts';

type CapacityCardProps = {
  capacity: Capacity;
  /** Hours the open points take, at `hoursPerPoint`. */
  needed: number;
  hoursPerPoint: number;
  onHoursPerPoint: (value: string) => void;
};

// The iteration's open work against the free time left, overall and task by task in order of deadline.
export default function CapacityCard({
  capacity: cap,
  needed,
  hoursPerPoint,
  onHoursPerPoint,
}: CapacityCardProps) {
  const ratio = cap.freeHours ? needed / cap.freeHours : needed ? Infinity : 0;

  return (
    <Card>
      <div className="progresshead">
        <h2>
          תכולה מול זמן פנוי (עד {shortDate(cap.until)}, {cap.workdays} ימי עבודה)
        </h2>
        <label className="hpp">
          שעות עבודה לנקודה:
          <input
            type="number"
            min="0.5"
            max="40"
            step="0.5"
            value={hoursPerPoint}
            onChange={(e) => onHoursPerPoint(e.target.value)}
          />
        </label>
      </div>
      <p>
        <span className={`health ${loadHealth(ratio)}`}>{loadText(ratio)}</span> נדרשות{' '}
        {hoursText(needed)} מתוך {hoursText(cap.freeHours)} פנויות
        {Number.isFinite(ratio) && ` (${Math.round(ratio * 100)}% ניצול)`}
        {ratio > 1
          ? ` · חסרות ${hoursText(needed - cap.freeHours)}`
          : ` · נשארות ${hoursText(cap.freeHours - needed)}`}
      </p>
      <DrawOnView className="loadbar">
        <span className={loadHealth(ratio)} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </DrawOnView>
      {cap.tasks.length === 0 ? (
        <p className="muted">אין משימות פתוחות באיטרציה.</p>
      ) : (
        <CapacityTasks capacity={cap} hoursPerPoint={hoursPerPoint} />
      )}
      <p className="muted small">
        ההערכה היא לפי נקודות הסיפור כפול השעות לנקודה, בלי להפחית עבודה שכבר נעשתה. המשימות מסודרות
        לפי יעד.
      </p>
    </Card>
  );
}

// Each task adds its hours to those before it; it fits if the total is ready by its own deadline.
function CapacityTasks({
  capacity: cap,
  hoursPerPoint,
}: {
  capacity: Capacity;
  hoursPerPoint: number;
}) {
  let cumulative = 0;
  return (
    <table>
      <thead>
        <tr>
          {CAPACITY_COLUMNS.map((c, i) => (
            <th key={i}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {cap.tasks.map((t) => {
          cumulative += t.points * hoursPerPoint;
          const fits = !t.overdue && cumulative <= t.freeUntilDue;
          return (
            <tr key={t.key}>
              <td>
                <TaskLink id={t.key} />
              </td>
              <td>{t.title}</td>
              <td>
                <StatusBadge status={t.status} />
              </td>
              <td>{t.due ? shortDate(t.due) : 'סוף איטרציה'}</td>
              <td>{hoursText(t.points * hoursPerPoint)}</td>
              <td>
                {hoursText(cumulative)} / {hoursText(t.freeUntilDue)}
              </td>
              <td>
                <span className={`health ${fits ? 'on_track' : 'at_risk'}`}>
                  {t.overdue ? 'באיחור' : fits ? 'נכנס' : 'לא נכנס'}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

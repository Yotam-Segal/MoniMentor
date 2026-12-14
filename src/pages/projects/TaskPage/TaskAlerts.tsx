import { longDate } from '@/lib/format.ts';
import type { TaskDetail } from '@shared/types.ts';

// Red lines for a task that is blocked or late.
export default function TaskAlerts({ task: t }: { task: TaskDetail }) {
  return (
    <>
      {t.status === 'Blocked' && (
        <p className="healthtext at_risk">⛔ {t.note ?? 'המשימה חסומה'}</p>
      )}
      {t.overdue && <p className="healthtext at_risk">⏰ המשימה באיחור (יעד {longDate(t.due)})</p>}
    </>
  );
}

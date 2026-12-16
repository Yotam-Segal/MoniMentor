import Card from '@/components/ui/Card.tsx';
import StatusBadge from '@/components/projects/StatusBadge.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import type { Ticket } from '@shared/types.ts';
import { TASK_COLUMNS } from './PersonPage.store.ts';

export default function OpenTasksCard({ tickets }: { tickets: Ticket[] }) {
  return (
    <Card className="fullrow" title="✅ משימות פתוחות">
      {tickets.length === 0 && <p className="muted">אין משימות פתוחות.</p>}
      {tickets.length > 0 && (
        <table>
          <thead>
            <tr>
              {TASK_COLUMNS.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.key}>
                <td>
                  <TaskLink id={t.key} />
                </td>
                <td>
                  <a href={`#/task/${t.key}`}>{t.title}</a>
                </td>
                <td>
                  <StatusBadge status={t.status} />
                </td>
                <td>{t.points}</td>
                <td>{t.due ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

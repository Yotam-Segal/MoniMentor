import Card from '@/components/ui/Card.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import type { TaskBrief } from '@shared/types.ts';

// Blocked or past their deadline: what the week starts with. Nothing when there is none.
export default function CarriedOver({ tasks }: { tasks: TaskBrief[] }) {
  if (tasks.length === 0) return null;
  return (
    <Card title="⚠️ נגרר לשבוע הבא (חסום או שעבר היעד)">
      <ul className="plain">
        {tasks.map((t) => (
          <li key={t.key}>
            <TaskLink id={t.key} /> {t.title}{' '}
            <small className="muted">
              · {t.assignee}
              {t.note ? ` · ${t.note}` : ''}
            </small>
          </li>
        ))}
      </ul>
    </Card>
  );
}

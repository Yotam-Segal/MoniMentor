import StatusBadge from '@/components/projects/StatusBadge.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import Card from '@/components/ui/Card.tsx';
import { shortDate } from '@/lib/format.ts';
import type { MeetingPrep, TaskBrief } from '@shared/types.ts';
import styles from './MeetingPage.module.css';

// The open tasks worth raising, and what was closed since we last met.
export default function TasksCard({ prep }: { prep: MeetingPrep }) {
  const { issues, closed, since } = prep;
  const sinceText = since.previous
    ? `מאז הפגישה הקודמת (${shortDate(since.date)})`
    : `מאז ${shortDate(since.date)}`;

  return (
    <div className="grid2 dashgrid">
      <Card title="משימות שכדאי להעלות">
        <TaskRows tasks={issues} empty="אין משימות חסומות, באיחור או עם יעד קרוב." />
      </Card>
      <Card title={`נסגר ${sinceText}`}>
        <TaskRows tasks={closed} empty="לא נסגרו משימות." />
      </Card>
    </div>
  );
}

function TaskRows({ tasks, empty }: { tasks: TaskBrief[]; empty: string }) {
  if (tasks.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="plain">
      {tasks.map((t) => (
        <li key={t.key} className={styles.task}>
          <span>
            <TaskLink id={t.key} /> {t.title}
            <small className="muted">
              {' '}
              · {t.assignee}
              {t.due && t.status !== 'Done' && ` · יעד ${shortDate(t.due)}`}
            </small>
          </span>
          {t.status !== 'Done' && <StatusBadge status={t.status} />}
        </li>
      ))}
    </ul>
  );
}

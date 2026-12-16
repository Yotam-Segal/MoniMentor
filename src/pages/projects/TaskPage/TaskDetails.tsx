import Card from '@/components/ui/Card.tsx';
import Avatar from '@/components/ui/Avatar.tsx';
import { longDate } from '@/lib/format.ts';
import type { TaskDetail } from '@shared/types.ts';

// Who, where and when: assignee, sprint, iteration, points and dates.
export default function TaskDetails({ task: t }: { task: TaskDetail }) {
  return (
    <Card title="ℹ️ פרטים">
      <dl className="details">
        <dt>אחראי</dt>
        <dd>
          <a className="who" href={`#/person/${t.assignee.id}`}>
            <Avatar person={t.assignee} size={28} /> {t.assignee.fullName}
          </a>
        </dd>
        <dt>ספרינט</dt>
        <dd>
          {t.project ? <a href={`#/project/${t.project.id}`}>{t.project.name}</a> : 'ללא ספרינט'}
        </dd>
        <dt>איטרציה</dt>
        <dd>
          {t.sprint.name}
          {t.sprint.start && (
            <small className="muted">
              {' '}
              ({longDate(t.sprint.start)} – {longDate(t.sprint.end)})
            </small>
          )}
        </dd>
        <dt>נקודות</dt>
        <dd>{t.points}</dd>
        <dt>נוצרה</dt>
        <dd>{longDate(t.created)}</dd>
        <dt>יעד</dt>
        <dd>{longDate(t.due)}</dd>
        <dt>נסגרה</dt>
        <dd>{longDate(t.resolved)}</dd>
      </dl>
    </Card>
  );
}

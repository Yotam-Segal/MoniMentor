import Card from '@/components/ui/Card.tsx';
import { longDate } from '@/lib/format.ts';
import type { TaskDetail } from '@shared/types.ts';

// Calendar meetings that talk about the task. Nothing when there are none.
export default function TaskMeetings({ meetings }: { meetings: TaskDetail['meetings'] }) {
  if (meetings.length === 0) return null;
  return (
    <Card title="🗓️ פגישות על המשימה">
      <ul className="plain">
        {meetings.map((m) => (
          <li key={m.id}>
            {longDate(m.date)} {m.start} · {m.title}{' '}
            <small className="muted">· {m.people.join(', ')}</small>
          </li>
        ))}
      </ul>
    </Card>
  );
}

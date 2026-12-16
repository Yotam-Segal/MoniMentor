import Card from '@/components/ui/Card.tsx';
import { longDate } from '@/lib/format.ts';
import type { TaskDetail } from '@shared/types.ts';

export default function TaskTimeline({ history }: { history: TaskDetail['history'] }) {
  return (
    <Card title="🕒 ציר זמן">
      <ul className="plain timeline">
        {history.map((h, i) => (
          <li key={i}>
            <small className="muted">{longDate(h.date)}</small>
            <div>{h.text}</div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

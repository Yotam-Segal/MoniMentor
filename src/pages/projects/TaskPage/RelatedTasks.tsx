import Card from '@/components/ui/Card.tsx';
import StatusBadge from '@/components/projects/StatusBadge.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import type { TaskDetail } from '@shared/types.ts';

// The other tasks of the same sprint. Nothing when there are none.
export default function RelatedTasks({ tasks }: { tasks: TaskDetail['related'] }) {
  if (tasks.length === 0) return null;
  return (
    <Card title="🔗 משימות נוספות בספרינט">
      <table>
        <tbody>
          {tasks.map((r) => (
            <tr key={r.key}>
              <td>
                <TaskLink id={r.key} />
              </td>
              <td>{r.title}</td>
              <td>{r.assigneeName}</td>
              <td>
                <StatusBadge status={r.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

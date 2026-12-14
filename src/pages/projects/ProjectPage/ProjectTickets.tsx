import Card from '@/components/ui/Card.tsx';
import StatusBadge from '@/components/projects/StatusBadge.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import NewTask from '@/components/projects/JiraTaskForms/NewTask.tsx';
import NewMockTask from '@/components/projects/MockForms/NewMockTask.tsx';
import type { ProjectDetail } from '@shared/types.ts';
import { TICKET_COLUMNS } from './ProjectPage.store.ts';

type ProjectTicketsProps = { project: ProjectDetail; onChange: () => void };

// The sprint's tasks in Jira, and the forms that add one.
export default function ProjectTickets({ project: p, onChange }: ProjectTicketsProps) {
  return (
    <Card title="🎫 משימות הספרינט ב-Jira">
      <NewTask project={p.id} onDone={onChange} />
      <NewMockTask project={p.id} onDone={onChange} />
      <table>
        <thead>
          <tr>
            {TICKET_COLUMNS.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {p.tickets.map((t) => (
            <tr key={t.key}>
              <td>
                <TaskLink id={t.key} />
              </td>
              <td>
                <a href={`#/task/${t.key}`}>{t.title}</a>
              </td>
              <td>
                <a href={`#/person/${t.assignee}`}>{t.assigneeName}</a>
              </td>
              <td>
                <StatusBadge status={t.status} />
              </td>
              <td>{t.points}</td>
              <td>{t.sprint}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

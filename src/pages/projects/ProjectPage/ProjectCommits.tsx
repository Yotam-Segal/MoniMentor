import Card from '@/components/ui/Card.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import type { ProjectDetail } from '@shared/types.ts';

// The latest commits linked to the sprint's tasks. Nothing when there are none.
export default function ProjectCommits({ commits }: { commits: ProjectDetail['commits'] }) {
  if (commits.length === 0) return null;
  return (
    <Card title="💻 פעילות אחרונה ב-Git">
      <ul className="plain">
        {commits.map((c) => (
          <li key={c.hash} className="commit">
            <code>{c.hash}</code> {c.message}
            <small className="muted">
              {' '}
              · {c.authorName} · {c.date} · <TaskLink id={c.ticket} />
            </small>
          </li>
        ))}
      </ul>
    </Card>
  );
}

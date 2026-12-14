import Card from '@/components/ui/Card.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import type { Commit } from '@shared/types.ts';

// The person's latest commits.
export default function GitCard({ commits }: { commits: Commit[] }) {
  return (
    <Card className="fullrow" title="💻 פעילות אחרונה ב-Git">
      <ul className="plain">
        {commits.map((c) => (
          <li key={c.hash} className="commit">
            <code>{c.hash}</code> {c.message} {c.ticket && <TaskLink id={c.ticket} />}
            <small className="muted">
              {' '}
              · {c.date} · +{c.additions}/-{c.deletions}
            </small>
          </li>
        ))}
      </ul>
    </Card>
  );
}

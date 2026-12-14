import Card from '@/components/ui/Card.tsx';
import type { TaskDetail } from '@shared/types.ts';

type TaskCodeProps = Pick<TaskDetail, 'commits' | 'changes'>;

// The commits that mention the task, and how much code they changed.
export default function TaskCode({ commits, changes }: TaskCodeProps) {
  return (
    <Card title="💻 קוד (Git)">
      {commits.length === 0 ? (
        <p className="muted">אין עדיין קומיטים למשימה.</p>
      ) : (
        <>
          <p className="muted">
            {commits.length} קומיטים · {changes.files} קבצים · +{changes.additions}/-
            {changes.deletions}
          </p>
          <ul className="plain">
            {commits.map((c) => (
              <li key={c.hash} className="commit">
                <code>{c.hash}</code> {c.message}
                <small className="muted">
                  {' '}
                  · {c.authorName} · +{c.additions}/-{c.deletions}
                </small>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

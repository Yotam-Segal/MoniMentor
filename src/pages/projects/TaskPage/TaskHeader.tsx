import StatusBadge from '@/components/projects/StatusBadge.tsx';
import type { TaskDetail } from '@shared/types.ts';
import { TYPE_HE } from './TaskPage.store.ts';

export default function TaskHeader({ task: t }: { task: TaskDetail }) {
  return (
    <header className="projhead">
      <div>
        <div className="muted">
          {t.key} · {TYPE_HE[t.type] ?? t.type}
        </div>
        <h1 className="pagetitle">{t.title}</h1>
      </div>
      <StatusBadge status={t.status} />
    </header>
  );
}

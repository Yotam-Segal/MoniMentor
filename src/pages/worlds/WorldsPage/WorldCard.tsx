import Icon from '@/components/ui/Icon.tsx';
import type { World } from '@shared/types.ts';

// A world's tile: its description, how many files, and the sprints it is linked to.
export default function WorldCard({ world: w }: { world: World }) {
  return (
    <a className="card worldcard" href={`#/world/${w.id}`}>
      <h2>
        <Icon name="worlds" /> {w.name}
      </h2>
      <p className="muted excerpt" dir="auto">
        {w.description || 'אין עדיין תיאור'}
      </p>
      <small className="muted">
        {w.files.length} קבצים ·{' '}
        {w.projects.length ? w.projects.map((p) => p.name).join(', ') : 'לא מקושר לספרינט'}
      </small>
    </a>
  );
}

import Icon from '@/components/ui/Icon.tsx';
import type { Initiative, NamedRef } from '@shared/types.ts';

const names = (items: NamedRef[]) => items.map((x) => x.name).join(', ') || '—';

// A project's tile: its description and what it is linked to.
export default function InitiativeCard({ initiative: x }: { initiative: Initiative }) {
  return (
    <a className="card worldcard" href={`#/initiative/${x.id}`}>
      <h2>
        <Icon name="initiatives" /> {x.name}
      </h2>
      <p className="muted excerpt" dir="auto">
        {x.description || 'אין עדיין תיאור'}
      </p>
      <small className="muted">ספרינטים: {names(x.sprints)}</small>
      <small className="muted">עולמות תוכן: {names(x.worlds)}</small>
      <small className="muted">
        מאגרי Git: <bdi>{x.repos.join(', ') || '—'}</bdi>
      </small>
    </a>
  );
}

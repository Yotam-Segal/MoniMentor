import HealthBadge from '@/components/projects/ProjectHealth/HealthBadge.tsx';
import { longDate } from '@/lib/format.ts';
import type { ProjectDetail } from '@shared/types.ts';

// Name, description, owner and dates of the sprint, its health and what it means.
export default function ProjectHeader({ project: p }: { project: ProjectDetail }) {
  return (
    <>
      <header className="projhead">
        <div>
          <h1 className="pagetitle">{p.name}</h1>
          <p className="muted">{p.description}</p>
          <div className="muted small">
            אחראי: <a href={`#/person/${p.owner.id}`}>{p.owner.fullName}</a> · שלב: {p.phase} ·{' '}
            {longDate(p.start)} ← {longDate(p.target)}
          </div>
        </div>
        <HealthBadge health={p.health} />
      </header>
      <p className={`healthtext ${p.health}`}>{p.healthText}</p>
    </>
  );
}

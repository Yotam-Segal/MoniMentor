import Avatar from '@/components/ui/Avatar.tsx';
import HealthBadge from '@/components/projects/ProjectHealth/HealthBadge.tsx';
import ProgressBar from '@/components/projects/ProjectHealth/ProgressBar.tsx';
import { shortDate } from '@/lib/format.ts';
import type { ProjectSummary } from '@shared/types.ts';
import styles from './ProjectCard.module.css';

type ProjectCardProps = { project: ProjectSummary };

// Clickable sprint tile.
export default function ProjectCard({ project: p }: ProjectCardProps) {
  return (
    <a className={styles.card} href={`#/project/${p.id}`}>
      <div className={styles.top}>
        <strong className={styles.name}>{p.name}</strong>
        <HealthBadge health={p.health} />
      </div>
      <small className="muted">{p.description}</small>
      <small className="muted">אחראי: {p.owner.fullName}</small>
      <ProgressBar value={p.progress} expected={p.expectedProgress} health={p.health} />
      <div className={styles.meta}>
        <span>
          {p.progress}% · {p.donePoints}/{p.totalPoints} נק׳
        </span>
        <span>
          יעד {shortDate(p.target)} ({p.daysLeft} ימים)
        </span>
      </div>
      <div className={styles.avatars}>
        {p.members.map((m) => (
          <Avatar key={m.id} person={m} size={28} />
        ))}
      </div>
    </a>
  );
}

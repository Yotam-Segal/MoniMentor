import type { ProjectSummary } from '@shared/types.ts';
import ProjectCard from './ProjectCard.tsx';
import styles from './ProjectCard.module.css';

// The tiles of several sprints, as many in a row as fit.
export default function ProjectGrid({ projects }: { projects: ProjectSummary[] }) {
  return (
    <div className={`staggered ${styles.grid}`}>
      {projects.map((p) => (
        <ProjectCard key={p.id} project={p} />
      ))}
    </div>
  );
}

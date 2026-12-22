import Card from '@/components/ui/Card.tsx';
import ProgressBar from '@/components/projects/ProjectHealth/ProgressBar.tsx';
import type { ProjectDetail } from '@shared/types.ts';

// How much of the sprint is done, against how much should be by now.
export default function ProjectProgress({ project: p }: { project: ProjectDetail }) {
  return (
    <Card>
      <div className="progresshead">
        <b>{p.progress}% הושלם</b>
        <span className="muted">
          {p.donePoints}/{p.totalPoints} נקודות · נותרו {p.daysLeft} ימים · צפוי כעת{' '}
          {p.expectedProgress}%
        </span>
      </div>
      <ProgressBar value={p.progress} expected={p.expectedProgress} health={p.health} />
    </Card>
  );
}

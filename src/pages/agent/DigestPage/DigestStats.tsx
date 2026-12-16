import Card from '@/components/ui/Card.tsx';
import Stat from '@/components/ui/Stat.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import type { DigestStats as Stats } from '@shared/types.ts';

// The numbers the summary was written from, and what is blocked now.
export default function DigestStats({ stats }: { stats: Stats }) {
  return (
    <div className="viz">
      <div className="stats">
        <Stat
          value={`${stats.pointsByStatus.Done ?? 0}/${stats.sprintTotalPoints}`}
          label={`נקודות הושלמו ב-${stats.sprint}`}
        />
        <Stat value={stats.blocked.length} label="משימות חסומות" />
        <Stat value={stats.weekCommitCount} label="קומיטים השבוע" />
      </div>
      {stats.blocked.length > 0 && (
        <Card title="⛔ חסומות כרגע">
          <ul className="plain">
            {stats.blocked.map((t) => (
              <li key={t.key}>
                <TaskLink id={t.key} /> {t.title}
                {t.note && <small className="muted"> · {t.note}</small>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

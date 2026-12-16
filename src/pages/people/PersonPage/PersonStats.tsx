import Stat from '@/components/ui/Stat.tsx';
import type { PersonView } from '@shared/types.ts';

export default function PersonStats({ person: p }: { person: PersonView }) {
  return (
    <div className="stats">
      <Stat label="משימות פתוחות" value={p.stats.openTickets} />
      <Stat label="נקודות פתוחות" value={p.stats.openPoints} />
      <Stat label="נסגרו השבוע" value={p.stats.closedThisWeek} />
      <Stat label="קומיטים השבוע" value={p.stats.commitsThisWeek} />
      {p.reports.length > 0 && <Stat label="אנשים בארגון" value={p.orgSize} />}
    </div>
  );
}

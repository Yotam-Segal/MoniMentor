import Stat from '@/components/ui/Stat.tsx';
import type { PersonView } from '@shared/types.ts';

export default function PersonStats({ person: p }: { person: PersonView }) {
  return (
    <div className="stats">
      <Stat tone="blue" label="משימות פתוחות" value={p.stats.openTickets} />
      <Stat tone="violet" label="נקודות פתוחות" value={p.stats.openPoints} />
      <Stat tone="good" label="נסגרו השבוע" value={p.stats.closedThisWeek} />
      <Stat tone="cyan" label="קומיטים השבוע" value={p.stats.commitsThisWeek} />
      {p.reports.length > 0 && <Stat tone="warn" label="אנשים בארגון" value={p.orgSize} />}
    </div>
  );
}

import Stat from '@/components/ui/Stat.tsx';
import type { ScheduleView } from '@shared/types.ts';
import { hoursText } from './SchedulePage.utils.ts';

// `needed`: hours that the open points of the iteration take.
export default function ScheduleStats({
  schedule: s,
  needed,
}: {
  schedule: ScheduleView;
  needed: number;
}) {
  const cap = s.capacity;
  return (
    <div className="stats">
      <Stat tone="good" value={hoursText(s.weekFree)} label="שעות פנויות בשבוע" />
      <Stat tone="blue" value={hoursText(s.weekBusy)} label="שעות בפגישות" />
      {cap && (
        <Stat tone="cyan" value={hoursText(cap.freeHours)} label={`פנוי עד סוף ${cap.sprint}`} />
      )}
      {cap && (
        <Stat
          tone="violet"
          value={hoursText(needed)}
          label={`נדרש ל-${cap.openPoints} נק׳ פתוחות`}
        />
      )}
    </div>
  );
}

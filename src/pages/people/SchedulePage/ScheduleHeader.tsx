import Avatar from '@/components/ui/Avatar.tsx';
import type { ScheduleView } from '@shared/types.ts';
import { hoursText } from './SchedulePage.utils.ts';

export default function ScheduleHeader({ schedule: s }: { schedule: ScheduleView }) {
  return (
    <header className="profile">
      <Avatar person={s.person} size={64} />
      <div>
        <h1 className="pagetitle">לוח זמנים וקיבולת – {s.person.fullName}</h1>
        <div className="muted">
          {s.person.role} · מקור: {s.source} · יום עבודה {s.workday.start}–{s.workday.end} (
          {hoursText(s.workday.hours)}), ראשון–חמישי
        </div>
      </div>
    </header>
  );
}

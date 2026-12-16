import { numericDate, shortDate } from '@/lib/format.ts';
import type { ISODate, ScheduleView } from '@shared/types.ts';

type WeekNavProps = {
  week: ScheduleView['week'];
  /** Showing a week other than this one: offer the way back. */
  isOtherWeek: boolean;
  /** A day of the week to show; '' for this week. */
  onPick: (week: ISODate | '') => void;
};

export default function WeekNav({ week, isOtherWeek, onPick }: WeekNavProps) {
  return (
    <div className="orgfilter">
      <button type="button" onClick={() => onPick(week.previous)}>
        → שבוע קודם
      </button>
      <strong>
        {shortDate(week.from)} – {numericDate(week.to)}
      </strong>
      <button type="button" onClick={() => onPick(week.next)}>
        שבוע הבא ←
      </button>
      {isOtherWeek && (
        <button type="button" onClick={() => onPick('')}>
          השבוע
        </button>
      )}
    </div>
  );
}

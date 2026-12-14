import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react';
import { linkTasks } from '@/components/projects/TaskLink.tsx';
import { shortDate, weekday } from '@/lib/format.ts';
import type { ScheduleDay, ScheduleEvent, ScheduleView } from '@shared/types.ts';
import { PX_PER_MIN } from './SchedulePage.store.ts';
import { hoursText, placeEvents, toMin, type PlacedEvent } from './SchedulePage.utils.ts';

type WeekCalendarProps = {
  schedule: ScheduleView;
  /** Opens a meeting in the form. Used only when the meetings are editable. */
  onEdit: (meeting: ScheduleEvent) => void;
};

// The working hours of the week, a column a day, with the meetings in place and the free slots under them.
export default function WeekCalendar({ schedule: s, onEdit }: WeekCalendarProps) {
  const start = toMin(s.workday.start);
  const end = toMin(s.workday.end);
  const height = (end - start) * PX_PER_MIN;
  const hourMarks: number[] = [];
  for (let m = Math.ceil(start / 60) * 60; m <= end; m += 60) hourMarks.push(m);
  const markTop = (m: number) => ({ top: (m - start) * PX_PER_MIN });

  return (
    <div className="card calwrap">
      <div className="calendar">
        <div className="calaxis">
          <div className="calhead" />
          <div className="calbody" style={{ height }}>
            {hourMarks.map((m) => (
              <span key={m} style={markTop(m)}>{`${m / 60}:00`}</span>
            ))}
          </div>
        </div>
        {s.days.map((d) => (
          <div key={d.date} className={`calday ${d.date === s.today ? 'today' : ''}`}>
            <DayHead day={d} />
            <div className="calbody" style={{ height }}>
              {hourMarks.map((m) => (
                <i key={m} style={markTop(m)} />
              ))}
              {placeEvents(d.events).map((e) => (
                <EventBlock
                  key={e.id}
                  event={e}
                  style={eventBox(e, start, end)}
                  onEdit={s.editable ? onEdit : undefined}
                />
              ))}
            </div>
            <div className="freeslots">
              {d.freeSlots.map((slot) => (
                <small key={slot.start}>
                  {slot.start}–{slot.end}
                </small>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DayHead({ day }: { day: ScheduleDay }) {
  return (
    <div className="calhead">
      <b>{weekday(day.date)}</b>
      <small>{shortDate(day.date)}</small>
      <span className="freebadge">פנוי {hoursText(day.freeHours)}</span>
    </div>
  );
}

type EventBlockProps = {
  event: PlacedEvent;
  style: CSSProperties;
  onEdit?: (e: ScheduleEvent) => void;
};

// A meeting in its day. When editable, a click or Enter opens it; task links inside the title keep working.
function EventBlock({ event: e, style, onEdit }: EventBlockProps) {
  const handleClick = (ev: MouseEvent) => {
    if (!(ev.target as Element).closest('a')) onEdit(e);
  };
  const handleKeyDown = (ev: KeyboardEvent) => {
    if (ev.target !== ev.currentTarget || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault();
    onEdit(e);
  };

  return (
    <div
      className={`calevent ${e.type} ${onEdit ? 'editable' : ''}`}
      title={eventTitle(e)}
      {...(onEdit && {
        role: 'button',
        tabIndex: 0,
        onClick: handleClick,
        onKeyDown: handleKeyDown,
      })}
      style={style}
    >
      <b>{e.start}</b> {linkTasks(e.title)}
    </div>
  );
}

// Where a meeting is drawn: clipped to the working day, at least 16px high, in its lane across.
function eventBox(e: PlacedEvent, dayStart: number, dayEnd: number): CSSProperties {
  const top = Math.max(toMin(e.start), dayStart);
  const bottom = Math.min(toMin(e.end), dayEnd);
  return {
    top: (top - dayStart) * PX_PER_MIN,
    height: Math.max(16, (bottom - top) * PX_PER_MIN - 2),
    right: `${(e.lane / e.lanes) * 100}%`,
    width: `calc(${100 / e.lanes}% - 3px)`,
  };
}

// The tooltip: time, title, who else, and the description on its own line.
function eventTitle(e: ScheduleEvent): string {
  const others = e.with.length ? ` · עם ${e.with.join(', ')}` : '';
  const description = e.description ? `\n${e.description}` : '';
  return `${e.start}–${e.end} · ${e.title}${others}${description}`;
}

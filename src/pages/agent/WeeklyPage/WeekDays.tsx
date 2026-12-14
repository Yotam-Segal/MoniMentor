import TaskLink, { linkTasks } from '@/components/projects/TaskLink.tsx';
import { weekdayDate } from '@/lib/format.ts';
import type { WeeklyStats } from '@shared/types.ts';

// A card a day: the team's free hours, the tasks due and the meetings.
export default function WeekDays({ days }: { days: WeeklyStats['days'] }) {
  return (
    <div className="weekgrid">
      {days.map((d) => (
        <div key={d.date} className="card weekday">
          <h2>{weekdayDate(d.date)}</h2>
          <div className="muted small">
            {d.freeHours} ש׳ פנויות בצוות · {d.meetings.length} פגישות
          </div>
          {d.due.map((t) => (
            <div key={t.key} className="duechip">
              יעד: <TaskLink id={t.key} /> <small>{t.assignee}</small>
            </div>
          ))}
          <ul className="plain">
            {d.meetings.map((m) => (
              <li key={m.start + m.title} title={m.attendees.join(', ')}>
                <small className="muted">{m.start}</small> {linkTasks(m.title)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

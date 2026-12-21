import Card from '@/components/ui/Card.tsx';
import NoCalendar from '@/components/people/NoCalendar.tsx';
import AddMeeting from '@/components/people/AddMeeting.tsx';
import MeetingLink from '@/components/people/MeetingLink.tsx';
import { linkTasks } from '@/components/projects/TaskLink.tsx';
import { dateTime, weekdayDate } from '@/lib/format.ts';
import type { ISODate, PersonEvent, PersonView } from '@shared/types.ts';

type ScheduleCardProps = {
  person: PersonView;
  onPickCalendar: (value: 'mock' | 'mine') => void;
  /** The calendar or its details changed: read the page again. */
  onChange: () => void;
};

// The coming week's meetings, day by day.
export default function ScheduleCard({ person: p, onPickCalendar, onChange }: ScheduleCardProps) {
  return (
    <Card title='בלו"ז קרוב'>
      {p.isMe && p.calendar.canUseOwn && <CalendarPicker person={p} onPick={onPickCalendar} />}
      {p.isMe && <AddMeeting onSynced={onChange} />}
      {p.access.status !== 'ok' ? (
        <NoCalendar person={p} access={p.access} onChange={onChange} />
      ) : (
        p.events.length === 0 && <p className="muted">אין אירועים קרובים.</p>
      )}
      {groupByDay(p.events).map(([date, events]) => (
        <div key={date} className="day">
          <div className="dayhead">{weekdayDate(date)}</div>
          {events.map((e) => (
            <div key={e.id} className="event">
              <span className="time">
                {e.start}–{e.end}
              </span>
              <span className={`eventtext ${e.type}`}>
                {linkTasks(e.title)}
                {e.with.length > 0 && <small className="muted"> · עם {e.with.join(', ')}</small>}
                {/* My own Outlook shown over the mock data: the agents do not read it. */}
                {p.isMe && !p.calendar.own && <MeetingLink id={e.id}>הכנה</MeetingLink>}
              </span>
            </div>
          ))}
        </div>
      ))}
    </Card>
  );
}

// The manager's choice between the mock calendar and their own Outlook calendar.
function CalendarPicker({
  person: p,
  onPick,
}: {
  person: PersonView;
  onPick: (value: 'mock' | 'mine') => void;
}) {
  return (
    <div className="orgfilter calpick">
      <button type="button" className={p.calendar.own ? '' : 'on'} onClick={() => onPick('mock')}>
        יומן דמה
      </button>
      <button type="button" className={p.calendar.own ? 'on' : ''} onClick={() => onPick('mine')}>
        היומן שלי
      </button>
      {p.calendar.own && <small className="muted">סונכרן {dateTime(p.calendar.syncedAt)}</small>}
    </div>
  );
}

function groupByDay(events: PersonEvent[]): [ISODate, PersonEvent[]][] {
  const days = new Map<ISODate, PersonEvent[]>();
  for (const e of events) days.set(e.date, [...(days.get(e.date) ?? []), e]);
  return [...days.entries()];
}

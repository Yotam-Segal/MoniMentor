import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import PageStatus from '@/components/ui/PageStatus.tsx';
import Card from '@/components/ui/Card.tsx';
import BackLink from '@/components/ui/BackLink.tsx';
import NoCalendar from '@/components/people/NoCalendar.tsx';
import AddMeeting from '@/components/people/AddMeeting.tsx';
import { calendarQuery, readCalendarPref } from '@/lib/calendarPref.ts';
import type { ISODate, ScheduleEvent, ScheduleView } from '@shared/types.ts';
import ScheduleHeader from './ScheduleHeader.tsx';
import WeekNav from './WeekNav.tsx';
import MeetingControls from './MeetingControls.tsx';
import ScheduleStats from './ScheduleStats.tsx';
import WeekCalendar from './WeekCalendar.tsx';
import CapacityCard from './CapacityCard.tsx';
import TeamCapacityCard from './TeamCapacityCard.tsx';
import { readHoursPerPoint, saveHoursPerPoint } from '@/lib/hoursPerPoint.ts';

// A week of a person's meetings, their free time, and whether the iteration's work fits into it.
export default function SchedulePage({ id }: { id: string }) {
  const [week, setWeek] = useState<ISODate | ''>(''); // '' = this week
  const [hoursPerPoint, setHoursPerPoint] = useState(readHoursPerPoint);
  const [version, setVersion] = useState(0);
  // The page is keyed by its route, so moving to another person starts with nothing open.
  const [editing, setEditing] = useState<Partial<ScheduleEvent> | null>(null);

  const query = new URLSearchParams(calendarQuery(id, readCalendarPref()));
  if (week) query.set('week', week);
  const { data, error } = useApi<ScheduleView>(`/api/person/${id}/schedule?${query}`, {
    refresh: version,
    keep: true,
  });

  const refresh = () => setVersion((v) => v + 1);
  const handleHoursPerPoint = (value: string) => setHoursPerPoint(saveHoursPerPoint(value));

  if (!data) return <PageStatus error={error} />;

  const { person, capacity } = data;
  const back = (
    <BackLink
      href={id === 'me' ? '#/' : `#/person/${person.id}`}
      label={`חזרה לדף של ${person.fullName}`}
    />
  );

  if (data.access.status !== 'ok') {
    return (
      <section className="wide person">
        {back}
        <h1 className="pagetitle">לוח זמנים וקיבולת – {person.fullName}</h1>
        <Card>
          <NoCalendar person={person} access={data.access} onChange={refresh} />
        </Card>
      </section>
    );
  }

  const handleMeetingSaved = (day?: ISODate) => {
    setEditing(null);
    // Follow a meeting that moved to another week.
    if (day && (day < data.week.from || day > data.week.to)) setWeek(day);
    refresh();
  };

  // No capacity when showing the real calendar next to mock tasks.
  const needed = capacity ? capacity.openPoints * hoursPerPoint : 0;

  return (
    <section className="wide person">
      {back}
      <ScheduleHeader schedule={data} />
      <WeekNav week={data.week} isOtherWeek={Boolean(week)} onPick={setWeek} />
      {id === 'me' && <AddMeeting onSynced={refresh} />}
      {data.editable && (
        <MeetingControls
          schedule={data}
          editing={editing}
          onEdit={setEditing}
          onSaved={handleMeetingSaved}
        />
      )}
      <ScheduleStats schedule={data} needed={needed} />
      <WeekCalendar schedule={data} onEdit={setEditing} />
      {capacity && (
        <CapacityCard
          capacity={capacity}
          needed={needed}
          hoursPerPoint={hoursPerPoint}
          onHoursPerPoint={handleHoursPerPoint}
        />
      )}
      {data.team.length > 0 && <TeamCapacityCard team={data.team} hoursPerPoint={hoursPerPoint} />}
    </section>
  );
}

import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import PageStatus from '@/components/ui/PageStatus.tsx';
import Dashboard from '@/charts/Dashboard/Dashboard.tsx';
import { calendarQuery, readCalendarPref, saveCalendarPref } from '@/lib/calendarPref.ts';
import type { PersonView } from '@shared/types.ts';
import PersonHeader from './PersonHeader.tsx';
import PersonStats from './PersonStats.tsx';
import AttentionCard from './AttentionCard.tsx';
import ReadyCard from './ReadyCard.tsx';
import ScheduleCard from './ScheduleCard.tsx';
import OpenTasksCard from './OpenTasksCard.tsx';
import TeamCard from './TeamCard.tsx';
import GitCard from './GitCard.tsx';

// A person's page. For the signed-in manager it is the home page, where the cards are a dashboard to arrange.
export default function PersonPage({ id }: { id: string }) {
  const [calendar, setCalendar] = useState(readCalendarPref);
  const [version, setVersion] = useState(0); // bumped to re-read after the calendar details changed
  const { data: person, error } = useApi<PersonView>(
    `/api/person/${id}${calendarQuery(id, calendar)}`,
    { refresh: version, keep: true }
  );

  const handlePickCalendar = (value: string) => {
    saveCalendarPref(value);
    setCalendar(value);
  };
  const handleCalendarChanged = () => setVersion((v) => v + 1);

  if (!person) return <PageStatus error={error} />;

  const cards = {
    ready: person.isMe && <ReadyCard key="ready" />,
    attention: <AttentionCard key="attention" person={person} />,
    schedule: (
      <ScheduleCard
        key="schedule"
        person={person}
        onPickCalendar={handlePickCalendar}
        onChange={handleCalendarChanged}
      />
    ),
    tasks: <OpenTasksCard key="tasks" tickets={person.openTickets} />,
    team: person.reports.length > 0 && <TeamCard key="team" reports={person.reports} />,
    git: person.recentCommits.length > 0 && <GitCard key="git" commits={person.recentCommits} />,
  };

  return (
    <section className="wide person">
      <PersonHeader person={person} />
      <PersonStats person={person} />
      {person.isMe ? (
        <Dashboard
          url="/api/home/widgets"
          version={version}
          builtins={cards}
          addedFirst
          legend="מה מוצג במסך הבית"
          example="המשימות הפתוחות שלי לפי ספרינט"
        />
      ) : (
        <div className="grid2 dashgrid">{Object.values(cards)}</div>
      )}
    </section>
  );
}

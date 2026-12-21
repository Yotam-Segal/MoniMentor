import AgentHeader from '@/components/agents/AgentHeader.tsx';
import BackLink from '@/components/ui/BackLink.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import { weekdayDate } from '@/lib/format.ts';
import { useApi } from '@/lib/hooks.ts';
import type { MeetingPrep } from '@shared/types.ts';
import Briefing from './Briefing.tsx';
import ContextCard from './ContextCard.tsx';
import FollowUpsCard from './FollowUpsCard.tsx';
import NoteCard from './NoteCard.tsx';
import ParticipantsCard from './ParticipantsCard.tsx';
import PastNotesCard from './PastNotesCard.tsx';
import TasksCard from './TasksCard.tsx';

// One of my meetings: the briefing before it, the facts behind it, and the summary after it.
// `id` comes from the address still encoded, so it goes into the API's address as it is.
export default function MeetingPage({ id }: { id: string }) {
  const url = `/api/meeting-prep/${id}`;
  const { data: prep, error, setData, reload } = useApi<MeetingPrep>(url);
  const back = <BackLink href="#/meetings" label="חזרה לפגישות" />;
  if (!prep) return <PageStatus error={error}>{back}</PageStatus>;

  const { meeting } = prep;
  const isPast = meeting.date < prep.today;
  const note = (
    <>
      <NoteCard url={url} note={prep.note} onSaved={setData} />
      <FollowUpsCard url={url} prep={prep} onChange={setData} />
    </>
  );

  return (
    <section className="wide daily">
      {back}
      <AgentHeader as="meeting" title={meeting.title} back={false}>
        {weekdayDate(meeting.date)}, {meeting.start}–{meeting.end}
        {meeting.with.length > 0 && ` · עם ${meeting.with.join(', ')}`}
      </AgentHeader>
      {meeting.description && <p dir="auto">{meeting.description}</p>}

      {isPast && note}
      <Briefing url={url} briefing={prep.briefing} isPast={isPast} onWritten={reload} />
      <ParticipantsCard participants={prep.participants} others={prep.others} />
      <TasksCard prep={prep} />
      <PastNotesCard notes={prep.pastNotes} />
      <ContextCard prep={prep} />
      {!isPast && note}
    </section>
  );
}

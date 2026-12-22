import AgentHeader from '@/components/agents/AgentHeader.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import { useApi } from '@/lib/hooks.ts';
import { startMeetingsDraft } from '@/lib/scheduleDraft.ts';
import type { MeetingList as Meetings } from '@shared/types.ts';
import MeetingList from './MeetingList.tsx';

// My meetings: the coming ones to prepare for, and the recent ones to summarise.
export default function MeetingsPage() {
  const { data, error } = useApi<Meetings>('/api/meeting-prep');
  if (!data) return <PageStatus error={error} />;

  return (
    <section className="wide">
      <AgentHeader as="meeting" title="הכנה לפגישה">
        בחרו פגישה וקבלו תדריך קצר: מה צריך לדעת, עם מי מדברים ועל מה כדאי לדבר. סיכום שתכתבו אחרי
        פגישה ישמש להכנה לפגישות הבאות.
      </AgentHeader>
      <div className="orgfilter">
        <button type="button" onClick={startMeetingsDraft}>
          הכן אוטומטית כל בוקר
        </button>
      </div>
      <MeetingList
        title="פגישות קרובות"
        meetings={data.upcoming}
        empty="אין פגישות ביומן בשבועיים הקרובים."
      />
      <MeetingList
        title="פגישות שהיו"
        meetings={data.past}
        empty="לא היו פגישות ביומן בחודש האחרון."
      />
    </section>
  );
}

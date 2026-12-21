import { useState, type FormEvent } from 'react';
import AgentDocument from '@/components/agents/AgentDocument.tsx';
import DocActions from '@/components/agents/DocActions.tsx';
import TextAreaField from '@/components/ui/TextAreaField.tsx';
import { api } from '@/lib/api.ts';
import { shortDateTime } from '@/lib/format.ts';
import { useAction } from '@/lib/hooks.ts';
import type { MeetingBriefing } from '@shared/types.ts';
import { BRIEFING_STEPS, MAX_FOCUS } from './MeetingPage.store.ts';

type BriefingProps = {
  /** The meeting's address in the API. */
  url: string;
  briefing: MeetingBriefing | null;
  /** A meeting that was held needs no new briefing; the one it had is still shown. */
  isPast: boolean;
  onWritten: () => void;
};

// What I want from the meeting, and the briefing the agent writes. The last one is kept on the server.
export default function Briefing({ url, briefing, isPast, onWritten }: BriefingProps) {
  const [focus, setFocus] = useState(briefing?.focus ?? '');
  const { busy, error, run } = useAction();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api<MeetingBriefing>('POST', `${url}/briefing`, { focus });
      onWritten();
    });
  };

  return (
    <>
      {!isPast && (
        <form className="card connform" onSubmit={handleSubmit}>
          <TextAreaField
            label="מה חשוב לך להשיג בפגישה? (לא חובה)"
            value={focus}
            maxLength={MAX_FOCUS}
            rows={2}
            disabled={busy}
            onChange={(e) => setFocus(e.target.value)}
          />
          <div className="orgfilter">
            <button type="submit" className={briefing ? '' : 'on'} disabled={busy}>
              {briefing ? 'הכן מחדש' : 'הכן אותי לפגישה'}
            </button>
            {briefing && <DocActions markdown={briefing.markdown} />}
          </div>
        </form>
      )}
      <AgentDocument
        as="meeting"
        steps={BRIEFING_STEPS}
        busy={busy}
        error={error}
        markdown={busy ? null : briefing?.markdown}
      >
        {briefing && (
          <small className="muted">התדריך נכתב ב-{shortDateTime(briefing.generatedAt)}</small>
        )}
      </AgentDocument>
    </>
  );
}

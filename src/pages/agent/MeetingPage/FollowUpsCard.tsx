import { useState } from 'react';
import Card from '@/components/ui/Card.tsx';
import { api } from '@/lib/api.ts';
import { useAction } from '@/lib/hooks.ts';
import type { MeetingPrep } from '@shared/types.ts';
import FollowUpForm from './FollowUpForm.tsx';
import HandledFollowUp from './HandledFollowUp.tsx';

type FollowUpsCardProps = {
  /** The meeting's address in the API. */
  url: string;
  prep: MeetingPrep;
  onChange: (prep: MeetingPrep) => void;
};

// From the summary to tasks: the agent proposes, and each task is created only when it is approved.
export default function FollowUpsCard({ url, prep, onChange }: FollowUpsCardProps) {
  const { busy, error, run } = useAction();
  const [warning, setWarning] = useState('');
  const { note, followUps, followUpOptions: options } = prep;
  if (!note && !followUps?.length) return null;

  const pending = followUps?.filter((f) => f.state === 'pending') ?? [];
  const handled = followUps?.filter((f) => f.state !== 'pending') ?? [];

  const handleExtract = () =>
    run(async () => onChange(await api<MeetingPrep>('POST', `${url}/follow-ups`)));
  const handleCreated = (updated: MeetingPrep, createWarning: string | null) => {
    setWarning(createWarning ?? '');
    onChange(updated);
  };

  return (
    <Card title="משימות מהסיכום">
      <p className="muted">
        הסוכן קורא את הסיכום השמור ומציע משימות. משימה נוצרת רק אחרי שאישרת אותה.
      </p>
      {!options.canCreate && (
        <p className="muted">
          כדי ליצור משימות צריך <a href="#/settings/connections">לחבר את Jira</a>.
        </p>
      )}
      <div className="orgfilter">
        <button
          type="button"
          className={followUps ? '' : 'on'}
          disabled={busy || !note}
          onClick={handleExtract}
        >
          {extractLabel(busy, Boolean(followUps))}
        </button>
      </div>
      {error && <p className="err">{error}</p>}
      {warning && <p className="err">{warning}</p>}

      {followUps && !busy && pending.length === 0 && (
        <p className="muted">
          {handled.length ? 'אין הצעות שמחכות לאישור.' : 'לא נמצאו בסיכום משימות לביצוע.'}
        </p>
      )}
      {!busy &&
        pending.map((f) => (
          <FollowUpForm
            key={f.id}
            url={`${url}/follow-ups/${f.id}`}
            followUp={f}
            options={options}
            onCreated={handleCreated}
            onDismissed={onChange}
          />
        ))}
      {handled.length > 0 && (
        <ul className="plain">
          {handled.map((f) => (
            <HandledFollowUp
              key={f.id}
              url={`${url}/follow-ups/${f.id}`}
              followUp={f}
              onRestored={onChange}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

function extractLabel(busy: boolean, searched: boolean): string {
  if (busy) return 'מחפש משימות…';
  return searched ? 'חלץ מחדש' : 'חלץ משימות';
}

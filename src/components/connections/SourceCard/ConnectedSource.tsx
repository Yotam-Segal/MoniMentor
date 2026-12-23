import { dateTime } from '@/lib/format.ts';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import type { SourceStatus } from '@shared/types.ts';

type ConnectedSourceProps = { source: SourceStatus; busy: boolean; onDisconnect: () => void };

// A connected source: how, what the last sync brought, and disconnecting it.
export default function ConnectedSource({ source, busy, onDisconnect }: ConnectedSourceProps) {
  return (
    <>
      <div className="muted small">{source.hint}</div>
      <p>
        {source.summary ?? 'עוד לא סונכרן'}
        {source.syncedAt && (
          <span className="muted small"> · סונכרן {dateTime(source.syncedAt)}</span>
        )}
      </p>
      {source.error && <p className="err small">{source.error}</p>}
      <div className="orgfilter">
        <ConfirmButton
          label="התנתק"
          question="לנתק? הפרטים והנתונים שנמשכו יימחקו מהמחשב."
          questionTag="span"
          yesLabel="כן, לנתק"
          disabled={busy}
          onConfirm={onDisconnect}
        />
      </div>
    </>
  );
}

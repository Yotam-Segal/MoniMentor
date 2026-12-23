import { dateTime } from '@/lib/format.ts';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import type { SharedCalendar, SourceStatus } from '@shared/types.ts';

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
      {source.details && <SharedCalendars calendars={source.details} />}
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

// The calendars others shared with the user, and those that could not be read.
function SharedCalendars({ calendars }: { calendars: SharedCalendar[] }) {
  return (
    <>
      <h3>לוחות שנה ששותפו איתי ({calendars.length})</h3>
      {calendars.length === 0 && <p className="muted">אף אחד עוד לא שיתף איתך יומן.</p>}
      <ul>
        {calendars.map((c) => (
          <li key={`${c.email}-${c.name}`}>
            {c.owner} · {c.name} <span className="muted small">{c.email}</span>
            {c.error && <span className="err small"> לא ניתן לקרוא</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

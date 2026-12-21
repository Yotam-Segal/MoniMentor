import { useReady } from '@/components/schedules/ReadyProvider.tsx';
import Card from '@/components/ui/Card.tsx';
import { useAction } from '@/lib/hooks.ts';
import type { ReadyDocument } from '@shared/types.ts';
import ReadyDocumentRow from './ReadyDocumentRow.tsx';

// What the scheduled tasks prepared lately, to read right on the desk.
export default function ReadyCard() {
  const { ready, error: loadError, markRead } = useReady();
  const { error: actionError, run } = useAction();
  const error = actionError || loadError;
  const handleOpen = (d: ReadyDocument) => run(() => markRead(d.scheduleId, d.at));

  return (
    <Card title="מוכן בשבילך">
      {error && <p className="err">{error}</p>}
      {!ready && !error && <p className="muted">טוען…</p>}
      {ready?.documents.length === 0 && (
        <p className="muted">אין מסמכים מהשבוע האחרון. מה שתתזמנו יחכה כאן.</p>
      )}
      {ready?.documents.map((d) => (
        <ReadyDocumentRow
          key={`${d.scheduleId} ${d.at}`}
          document={d}
          onOpen={() => handleOpen(d)}
        />
      ))}
      <p>
        <a href="#/schedules">למשימות המתוזמנות</a>
      </p>
    </Card>
  );
}

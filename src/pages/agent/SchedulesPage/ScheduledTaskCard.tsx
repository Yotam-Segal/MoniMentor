import { useState } from 'react';
import { api } from '@/lib/api.ts';
import { useReady } from '@/components/schedules/ReadyProvider.tsx';
import { dateTime } from '@/lib/format.ts';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import type { DataMode, ScheduledTask, ScheduleResult } from '@shared/types.ts';
import ScheduleResults from './ScheduleResults.tsx';
import { DAY_LABELS, KIND_LABEL } from './SchedulesPage.store.ts';

type ScheduledTaskCardProps = {
  schedule: ScheduledTask;
  /** The data mode now: a schedule made in the other one does not run. */
  mode: DataMode;
  busy: boolean;
  /** Runs a change and reads the list again. */
  act: <R>(fn: () => Promise<R>) => Promise<R | undefined>;
  onEdit: () => void;
};

// A scheduled task: what and when, its last run, and its buttons. Its results open below it.
export default function ScheduledTaskCard({
  schedule: s,
  mode,
  busy,
  act,
  onEdit,
}: ScheduledTaskCardProps) {
  const [results, setResults] = useState<ScheduleResult[] | null>(null); // shown when not null
  const [running, setRunning] = useState(false);

  const { markRead } = useReady();

  const loadResults = async () => {
    const loaded = await api<ScheduleResult[]>('GET', `/api/schedules/${s.id}/results`);
    setResults(loaded);
    // The newest one opens by itself, so it was seen here.
    if (loaded[0] && !loaded[0].readAt) await markRead(s.id, loaded[0].at);
  };
  const handleRun = () => {
    setRunning(true);
    act(async () => {
      await api('POST', `/api/schedules/${s.id}/run`);
      await loadResults();
    }).finally(() => setRunning(false));
  };
  const handleResults = () => (results ? setResults(null) : act(loadResults));
  const handleToggle = () =>
    act(() => api('PUT', `/api/schedules/${s.id}`, { enabled: !s.enabled }));
  const handleDelete = () => act(() => api('DELETE', `/api/schedules/${s.id}`));

  return (
    <div className="card">
      <div className="progresshead">
        <h2>
          <bdi>{s.name}</bdi>
        </h2>
        <span className={`health ${s.enabled ? 'on_track' : 'watch'}`}>
          {s.enabled ? 'פעיל' : 'כבוי'}
        </span>
      </div>
      <div className="muted small">
        {KIND_LABEL[s.kind]}
        {s.teamName && ` · ${s.teamName}`} · ימים {s.days.map((d) => DAY_LABELS[d]).join(' ')} ·
        בשעה {s.time}
        {s.mode !== mode && (
          <span className="err">
            {' '}
            · נוצר על {s.mode === 'live' ? 'נתונים אמיתיים' : 'נתוני דמה'}, ולא ירוץ במצב הנוכחי
          </span>
        )}
      </div>
      {s.prompt && <p dir="auto">{s.prompt}</p>}
      <div className="muted small">
        {s.last
          ? `הרצה אחרונה: ${dateTime(s.last.at)} · ${s.last.ok ? 'הצליחה' : 'נכשלה'}`
          : 'עוד לא רץ'}
      </div>

      <div className="orgfilter">
        <button type="button" disabled={busy || s.running} onClick={handleRun}>
          {running || s.running ? 'מפיק…' : 'הרץ עכשיו'}
        </button>
        <button type="button" onClick={handleResults}>
          {results ? 'הסתר תוצרים' : 'תוצרים'}
        </button>
        <button type="button" disabled={busy} onClick={handleToggle}>
          {s.enabled ? 'כבה' : 'הדלק'}
        </button>
        <button type="button" onClick={onEdit}>
          ערוך
        </button>
        <ConfirmButton
          label="מחק"
          question="למחוק גם את התוצרים?"
          questionTag="span"
          disabled={busy}
          onConfirm={handleDelete}
        />
      </div>

      {results && <ScheduleResults results={results} />}
    </div>
  );
}

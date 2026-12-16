import { useState } from 'react';
import { useAction, useApi, useInterval } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import { takeDraft } from '@/lib/scheduleDraft.ts';
import PageMessage from '@/components/ui/PageMessage.tsx';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import type { ScheduleInput, ScheduledTask, SchedulesData } from '@shared/types.ts';
import ScheduleForm from './ScheduleForm.tsx';
import ScheduledTaskCard from './ScheduledTaskCard.tsx';
import { EMPTY_SCHEDULE, REFRESH_MS } from './SchedulesPage.store.ts';

// Documents written on a schedule, on the server: which, when, and what they produced.
export default function SchedulesPage() {
  const { data, setData, error: loadError } = useApi<SchedulesData>('/api/schedules');
  const { busy, error: actionError, run } = useAction();
  const error = actionError || loadError;
  // null = closed, {} = new, a schedule = editing it. A draft arrives from the chat's "schedule this" button.
  const [editing, setEditing] = useState<Partial<ScheduledTask> | null>(() => takeDraft());

  // Awaited after a change, so the list on screen is fresh before the buttons come back.
  const reload = () => api<SchedulesData>('GET', '/api/schedules').then(setData);
  // Scheduled runs happen on the server; keep the list current.
  useInterval(() => reload().catch(() => {}), REFRESH_MS);

  /** Runs a change, then reads the list again. */
  const act = <R,>(fn: () => Promise<R>) =>
    run(async () => {
      const result = await fn();
      await reload();
      return result;
    });

  const handleSave = (values: ScheduleInput) =>
    act(async () => {
      if (editing.id) await api('PUT', `/api/schedules/${editing.id}`, values);
      else await api('POST', '/api/schedules', values);
      setEditing(null);
    });

  return (
    <section className="wide schedules">
      <AgentHeader as="schedules" title="משימות מתוזמנות" />
      {(error || !data) && <PageMessage error={error} />}

      {data &&
        (editing ? (
          <ScheduleForm
            key={editing.id ?? 'new'}
            initial={{ ...EMPTY_SCHEDULE, teamId: data.teams[0]?.id ?? '', ...editing }}
            teams={data.teams}
            busy={busy}
            onSave={handleSave}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <div className="orgfilter">
            <button type="button" onClick={() => setEditing({})}>
              ➕ תזמון חדש
            </button>
          </div>
        ))}

      {data?.schedules.length === 0 && !editing && <p className="muted">עוד אין תזמונים.</p>}

      {data?.schedules.map((s) => (
        <ScheduledTaskCard
          key={s.id}
          schedule={s}
          mode={data.mode}
          busy={busy}
          act={act}
          onEdit={() => setEditing(s)}
        />
      ))}
    </section>
  );
}

import { api } from '@/lib/api.ts';
import { useAction, useApi } from '@/lib/hooks.ts';
import type { ModelChange, ModelStatus } from '@shared/types.ts';
import ModelForm from './ModelForm.tsx';

// Which model the chat and the agents use: Claude, or the organization's own.
export default function ModelCard() {
  const { data: status, setData: setStatus, error: loadError } = useApi<ModelStatus>('/api/model');
  const { busy, error, run } = useAction();

  async function handleSave(change: ModelChange) {
    const saved = await run(() => api<ModelStatus>('PUT', '/api/model', change));
    if (saved) setStatus(saved);
    return Boolean(saved);
  }

  return (
    <div className="card">
      <div className="progresshead">
        <h2>מודל שפה</h2>
        {status && (
          <span className={`health ${status.ready ? 'on_track' : 'watch'}`}>
            {status.ready ? 'מוגדר' : 'לא מוגדר'}
          </span>
        )}
      </div>
      {status && (
        <>
          <p className="muted small">{inUse(status)}</p>
          <ModelForm status={status} busy={busy} onSave={handleSave} />
        </>
      )}
      {(error || loadError) && <p className="err">{error || loadError}</p>}
    </div>
  );
}

// The model in use, whatever is being typed in the form.
function inUse({ provider, ready, claude, organization }: ModelStatus): string {
  if (!ready) return 'בלי מודל, הצ׳אט והסוכנים לא יעבדו. שאר המסכים עובדים כרגיל.';
  return provider === 'claude'
    ? `בשימוש: Claude בענן · ${claude.model}`
    : `בשימוש: המודל של הארגון · ${organization.model} · ${organization.baseUrl}`;
}

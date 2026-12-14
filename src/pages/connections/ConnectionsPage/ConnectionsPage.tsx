import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import { api, type HttpMethod } from '@/lib/api.ts';
import Loader from '@/components/ui/Loader.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import SourceCard from '@/components/connections/SourceCard/SourceCard.tsx';
import useLoginPolling from '@/components/connections/useLoginPolling.ts';
import type { ConnectionStatus } from '@shared/types.ts';
import DataModeBar from './DataModeBar.tsx';
import { SYNC_STEPS } from './ConnectionsPage.store.ts';

type ConnectionsPageProps = {
  /** Called when the last connection was removed: the app goes back to the first-time setup. */
  onDisconnected: () => void;
};

// The sources: connect and disconnect each, choose mock or real data, and sync.
export default function ConnectionsPage({ onDisconnected }: ConnectionsPageProps) {
  const {
    data: status,
    setData: setStatus,
    error: loadError,
  } = useApi<ConnectionStatus>('/api/connections');
  const [busy, setBusy] = useState(false);
  const [actionError, setError] = useState('');
  const error = actionError || loadError;

  // Losing the last connection leads back to the first-time setup.
  function update(next: ConnectionStatus) {
    if (status?.anyConnected && !next.anyConnected) onDisconnected();
    else setStatus(next);
  }

  async function run(method: HttpMethod, url: string, body?: unknown) {
    setError('');
    setBusy(true);
    try {
      update(await api<ConnectionStatus>(method, url, body));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  useLoginPolling(status, setStatus);

  if (!status) return <PageStatus error={error} />;

  return (
    <section className="wide">
      <h1 className="pagetitle">🔌 חיבורים</h1>
      <p className="muted">
        הסנכרון רק קורא. שינויים ב-Jira נעשים רק כשאתם שומרים משימה. הפרטים נשמרים במחשב הזה עד
        להתנתקות.
      </p>

      <DataModeBar
        status={status}
        busy={busy}
        onMode={(mode) => run('PUT', '/api/connections/mode', { mode })}
        onSync={() => run('POST', '/api/connections/sync')}
      />

      {busy && <Loader as="sync" steps={SYNC_STEPS} />}
      {error && <p className="err">⚠️ {error}</p>}

      {status.sources.map((s) => (
        <SourceCard key={s.id} source={s} login={status.microsoftLogin} onChange={update} />
      ))}

      {status.anyConnected && (
        <div className="orgfilter">
          <ConfirmButton
            label="התנתק מהכל"
            question="להתנתק מהכל? כל פרטי החיבור והנתונים שנמשכו יימחקו מהמחשב."
            questionTag="span"
            yesLabel="כן, להתנתק"
            disabled={busy}
            onConfirm={() => run('DELETE', '/api/connections')}
          />
        </div>
      )}

      <p className="muted small">
        בנתונים אמיתיים, הצ׳אט והסוכנים שולחים משימות, קומיטים ופגישות ל-Claude API (ענן). זה נשאר
        כך עד המעבר ל-Ollama.
      </p>
    </section>
  );
}

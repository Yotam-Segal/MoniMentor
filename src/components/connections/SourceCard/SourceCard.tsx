import { useState } from 'react';
import { api, type HttpMethod } from '@/lib/api.ts';
import type { ConnectionStatus, SourceStatus } from '@shared/types.ts';
import ConnectedSource from './ConnectedSource.tsx';
import ConnectForm from './ConnectForm.tsx';
import { FORMS } from './SourceCard.store.tsx';
import { sourceState } from './SourceCard.utils.ts';

type SourceCardProps = {
  source: SourceStatus;
  /** Gets the connections' status after every change. */
  onChange: (status: ConnectionStatus) => void;
};

// One source: the connection form while disconnected, its state and a disconnect button once connected.
export default function SourceCard({ source, onChange }: SourceCardProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const state = sourceState(source);

  /** Sends a change to this source; `path` is under /api/connections/<id>. */
  async function run(method: HttpMethod, body?: unknown, path = '') {
    setBusy(true);
    setError('');
    try {
      onChange(await api<ConnectionStatus>(method, `/api/connections/${source.id}${path}`, body));
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const handleConnect = (values: Record<string, string>) => run('PUT', { values });

  return (
    <div className="card">
      <div className="progresshead">
        <h2>{source.label}</h2>
        <span className={`health ${state.health}`}>{state.label}</span>
      </div>

      {source.configured ? (
        <ConnectedSource source={source} busy={busy} onDisconnect={() => run('DELETE')} />
      ) : (
        <ConnectForm form={FORMS[source.id]} busy={busy} onConnect={handleConnect} />
      )}
      {error && <p className="err">{error}</p>}
    </div>
  );
}

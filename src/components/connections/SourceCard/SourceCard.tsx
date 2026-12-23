import { useState, type ReactNode } from 'react';
import { api, type HttpMethod } from '@/lib/api.ts';
import type { ConnectionStatus, MicrosoftLogin, SourceStatus } from '@shared/types.ts';
import ConnectedSource from './ConnectedSource.tsx';
import MicrosoftLoginSteps from './MicrosoftLoginSteps.tsx';
import ConnectForm from './ConnectForm.tsx';
import { FORMS, type SourceForm } from './SourceCard.store.tsx';
import { sourceState } from './SourceCard.utils.ts';

type SourceCardProps = {
  source: SourceStatus;
  /** What to ask for, for a source with several kinds of connection. */
  form?: SourceForm;
  /** Replaces the source's own name. */
  title?: string;
  /** Shown above the connection form. */
  children?: ReactNode;
  /** Something else is changing the connections right now. */
  disabled?: boolean;
  /** The Microsoft sign-in waiting for its code, if any. */
  login: MicrosoftLogin | null;
  /** Gets the connections' status after every change. */
  onChange: (status: ConnectionStatus) => void;
};

// One source: the connection form while disconnected, its state and a disconnect button once connected.
export default function SourceCard({
  source,
  form,
  title,
  children,
  disabled = false,
  login,
  onChange,
}: SourceCardProps) {
  const microsoft = source.id === 'microsoft';
  const [running, setBusy] = useState(false);
  const busy = running || disabled;
  const [error, setError] = useState('');
  const state = sourceState(source);
  const waiting = microsoft && login && !login.error;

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

  const handleConnect = (values: Record<string, string>) =>
    microsoft ? run('POST', { clientId: values.clientId }, '/login') : run('PUT', { values });

  return (
    <div className="card">
      <div className="progresshead">
        <h2>{title ?? source.label}</h2>
        <span className={`health ${state.health}`}>{state.label}</span>
      </div>

      {children}
      {source.configured ? (
        <ConnectedSource source={source} busy={busy} onDisconnect={() => run('DELETE')} />
      ) : waiting ? (
        <MicrosoftLoginSteps
          login={login}
          busy={busy}
          onCancel={() => run('DELETE', undefined, '/login')}
        />
      ) : (
        <ConnectForm form={form ?? FORMS[source.id]} busy={busy} onConnect={handleConnect} />
      )}
      {error && <p className="err">{error}</p>}
      {microsoft && !source.configured && login?.error && <p className="err">{login.error}</p>}
    </div>
  );
}

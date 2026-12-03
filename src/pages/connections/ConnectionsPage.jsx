import { useEffect, useState } from 'react';
import Loader from '../../components/ui/Loader.jsx';
import SourceCard from '../../components/connections/SourceCard.jsx';
import useLoginPolling from '../../components/connections/useLoginPolling.js';
import { api } from '../../lib/api.js';

export default function ConnectionsPage({ onDisconnected }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  async function run(method, url, body) {
    setError('');
    setBusy(true);
    try {
      update(await api(method, url, body));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Losing the last connection leads back to the first-time setup.
  function update(next) {
    if (status?.anyConnected && !next.anyConnected) onDisconnected();
    else setStatus(next);
  }

  useLoginPolling(status, setStatus);

  useEffect(() => {
    api('GET', '/api/connections').then(setStatus).catch((e) => setError(e.message));
  }, []);

  if (!status) return <section className="wide">{error ? <p className="err">⚠️ {error}</p> : <p className="muted">טוען…</p>}</section>;

  const live = status.mode === 'live';

  return (
    <section className="wide">
      <h1 className="pagetitle">🔌 חיבורים</h1>
      <p className="muted">הסנכרון רק קורא. שינויים ב-Jira נעשים רק כשאתם שומרים משימה. הפרטים נשמרים במחשב הזה עד להתנתקות.</p>

      <div className="orgfilter">
        <strong>מקור הנתונים:</strong>
        <button type="button" className={live ? '' : 'on'} disabled={busy} onClick={() => run('PUT', '/api/connections/mode', { mode: 'mock' })}>
          נתוני דמה
        </button>
        <button type="button" className={live ? 'on' : ''} disabled={busy || !status.canUseLive} onClick={() => run('PUT', '/api/connections/mode', { mode: 'live' })}>
          נתונים אמיתיים
        </button>
        <button type="button" disabled={busy || !status.anyConnected} onClick={() => run('POST', '/api/connections/sync')}>
          ↻ סנכרן עכשיו
        </button>
      </div>

      {busy && <Loader as="sync" steps={['מתחבר למקורות…', 'מושך נתונים…']} />}
      {error && <p className="err">⚠️ {error}</p>}

      {status.sources.map((s) => (
        <SourceCard key={s.id} source={s} login={status.microsoftLogin} onChange={update} />
      ))}

      {status.anyConnected && (
        <div className="orgfilter">
          {confirming ? (
            <>
              <span>להתנתק מהכל? כל פרטי החיבור והנתונים שנמשכו יימחקו מהמחשב.</span>
              <button type="button" disabled={busy} onClick={() => run('DELETE', '/api/connections')}>כן, להתנתק</button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)}>ביטול</button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)}>התנתק מהכל</button>
          )}
        </div>
      )}

      <p className="muted small">
        בנתונים אמיתיים, הצ׳אט והסוכנים שולחים משימות, קומיטים ופגישות ל-Claude API (ענן). זה נשאר כך עד המעבר ל-Ollama.
      </p>
    </section>
  );
}

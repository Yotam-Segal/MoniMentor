import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import Squad from '@/components/ui/Squad.tsx';
import ModelCard from '@/components/connections/ModelCard/ModelCard.tsx';
import SourceList from '@/components/connections/SourceList.tsx';
import useLoginPolling from '@/components/connections/useLoginPolling.ts';
import type { ConnectionStatus, DataMode } from '@shared/types.ts';
import { WELCOME_SQUAD } from './SetupPage.store.ts';

type SetupPageProps = {
  /** Called once a data mode was chosen: the app opens. */
  onDone: () => void;
};

// First entry while nothing is connected: connect any of the sources, then enter the app.
export default function SetupPage({ onDone }: SetupPageProps) {
  const {
    data: status,
    setData: setStatus,
    error: loadError,
  } = useApi<ConnectionStatus>('/api/connections');
  const [actionError, setError] = useState('');
  const error = actionError || loadError;

  useLoginPolling(status, setStatus);

  async function enter(mode: DataMode) {
    setError('');
    try {
      await api('PUT', '/api/connections/mode', { mode });
      onDone();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="setup">
      <Squad members={WELCOME_SQUAD} size={68} />
      <h1 className="pagetitle">ברוכים הבאים ל-MoniMentor</h1>
      <p className="muted">
        חברו את המקורות שלכם. הסנכרון רק קורא (ב-Jira אפשר גם ליצור ולערוך משימות), והפרטים נשמרים
        במחשב הזה עד שתתנתקו. אפשר לחבר רק חלק ולהוסיף אחר כך בהגדרות, בלשונית "חיבורים".
      </p>
      {error && <p className="err">{error}</p>}
      {status && <ModelCard />}
      {status && <SourceList status={status} onChange={setStatus} />}
      {status && (
        <>
          <div className="orgfilter">
            {status.canUseLive && (
              <button type="button" className="on" onClick={() => enter('live')}>
                כניסה עם הנתונים שלי
              </button>
            )}
            <button type="button" onClick={() => enter('mock')}>
              {status.anyConnected ? 'כניסה עם נתוני דמה' : 'המשך בלי חיבורים (נתוני דמה)'}
            </button>
          </div>
          <p className="muted small">
            עם נתונים אמיתיים, הצ׳אט והסוכנים שולחים משימות, קומיטים ופגישות למודל שהוגדר (Claude
            בענן, או המודל של הארגון).
          </p>
        </>
      )}
    </section>
  );
}

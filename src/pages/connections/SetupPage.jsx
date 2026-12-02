import { useEffect, useState } from 'react';
import SourceCard from '../../components/connections/SourceCard.jsx';
import useLoginPolling from '../../components/connections/useLoginPolling.js';
import { api } from '../../lib/api.js';
import { Squad } from '../../components/ui/Soldier.jsx';

// First entry while nothing is connected: connect any of the sources, then enter the app.
export default function SetupPage({ onDone }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');

  useLoginPolling(status, setStatus);

  useEffect(() => {
    api('GET', '/api/connections').then(setStatus).catch((e) => setError(e.message));
  }, []);

  async function enter(mode) {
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
      <Squad members={['sync', 'jira', 'mentor', 'outlook', 'security']} size={68} />
      <h1 className="pagetitle">ברוכים הבאים ל-MoniMentor</h1>
      <p className="muted">
        חברו את המקורות שלכם. הסנכרון רק קורא (ב-Jira אפשר גם ליצור ולערוך משימות), והפרטים נשמרים במחשב הזה עד שתתנתקו. אפשר לחבר רק חלק ולהוסיף אחר כך
        במסך "חיבורים".
      </p>
      {error && <p className="err">⚠️ {error}</p>}
      {status?.sources.map((s) => (
        <SourceCard key={s.id} source={s} login={status.microsoftLogin} onChange={setStatus} />
      ))}
      {status && (
        <>
          <div className="orgfilter">
            {status.canUseLive && (
              <button type="button" className="on" onClick={() => enter('live')}>כניסה עם הנתונים שלי</button>
            )}
            <button type="button" onClick={() => enter('mock')}>
              {status.anyConnected ? 'כניסה עם נתוני דמה' : 'המשך בלי חיבורים (נתוני דמה)'}
            </button>
          </div>
          <p className="muted small">
            עם נתונים אמיתיים, הצ׳אט והסוכנים שולחים משימות, קומיטים ופגישות ל-Claude API (ענן).
          </p>
        </>
      )}
    </section>
  );
}

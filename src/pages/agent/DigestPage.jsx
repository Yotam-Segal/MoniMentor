import { useState } from 'react';
import Markdown from '../../components/ui/Markdown.jsx';
import Loader from '../../components/ui/Loader.jsx';
import Soldier from '../../components/ui/Soldier.jsx';
import { TaskLink } from '../../components/projects/TaskLink.jsx';
import { api } from '../../lib/api.js';

const STEPS = [
  'אוסף משימות מ-Jira…',
  'סופר קומיטים מהשבוע…',
  'בודק חסמים וסיכונים…',
  'מנסח את הסיכום להנהלה…',
];
const date = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });

export default function DigestPage() {
  const [doc, setDoc] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  async function generate() {
    setBusy(true);
    setError('');
    setDoc(null);
    try {
      setDoc(await api('POST', '/api/digest'));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(doc.markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  const stats = doc?.stats;

  return (
    <section className="wide daily">
      <a className="back" href="#/agent">← חזרה לסוכנים</a>
      <h1 className="pagetitle withsoldier"><Soldier as="digest" size={56} />סיכום להנהלה</h1>
      <p className="muted">
        סיכום שבועי להנהלת החברה בשפה עסקית: תמצית, הישגים, סיכונים והמלצות לשבוע הבא.
        {stats && ` שבוע ${date(stats.week.from)} – ${date(stats.week.to)}.`}
      </p>

      <div className="orgfilter">
        <button type="button" className={doc ? '' : 'on'} onClick={generate} disabled={busy}>
          {doc ? '↻ הפק מחדש' : '📊 הפק סיכום'}
        </button>
        {doc && (
          <>
            <button type="button" onClick={copy}>{copied ? '✓ הועתק' : 'העתק'}</button>
            <button type="button" onClick={() => window.print()}>הדפס</button>
          </>
        )}
        <a href="#/schedules">⏰ להפקה קבועה</a>
      </div>

      {busy && <Loader as="digest" steps={STEPS} />}
      {error && <p className="err">⚠️ {error}</p>}

      {doc && (
        <>
          <div className="viz">
            <div className="stats">
              <div className="stat"><b>{stats.pointsByStatus.Done ?? 0}/{stats.sprintTotalPoints}</b><span>נקודות הושלמו ב-{stats.sprint}</span></div>
              <div className="stat"><b>{stats.blocked.length}</b><span>משימות חסומות</span></div>
              <div className="stat"><b>{stats.weekCommitCount}</b><span>קומיטים השבוע</span></div>
            </div>
            {stats.blocked.length > 0 && (
              <div className="card">
                <h2>⛔ חסומות כרגע</h2>
                <ul className="plain">
                  {stats.blocked.map((t) => (
                    <li key={t.key}>
                      <TaskLink id={t.key} /> {t.title}{t.note && <small className="muted"> · {t.note}</small>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <article className="card dailydoc">
            <Markdown text={doc.markdown} />
          </article>
        </>
      )}
    </section>
  );
}

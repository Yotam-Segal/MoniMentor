import { useEffect, useState } from 'react';
import Markdown from '../../components/ui/Markdown.jsx';
import { api } from '../../lib/api.js';
import { takeDraft } from '../../lib/scheduleDraft.js';
import Soldier from '../../components/ui/Soldier.jsx';

const KINDS = { daily: 'מסמך דיילי', weekly: 'תכנון שבועי', digest: 'סיכום הנהלה', custom: 'בקשה חופשית' };
const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const EMPTY = { name: '', kind: 'daily', teamId: '', prompt: '', days: [0, 1, 2, 3, 4], time: '08:00' };
const when = (iso) => new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });

function Form({ initial, teams, busy, onSave, onCancel }) {
  const [v, setV] = useState(initial);
  const bind = (key) => ({ value: v[key], onChange: (e) => setV({ ...v, [key]: e.target.value }) });
  const toggleDay = (d) => setV({ ...v, days: v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d].sort() });

  return (
    <form
      className="card connform"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v);
      }}
    >
      <label>
        מה להכין
        <select {...bind('kind')}>
          {Object.entries(KINDS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </label>
      {(v.kind === 'daily' || v.kind === 'weekly') && (
        <label>
          צוות
          <select {...bind('teamId')}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
      )}
      {v.kind === 'custom' && (
        <label>
          הבקשה
          <textarea required maxLength={2000} dir="auto" placeholder="למשל: סכם את הטיקטים שבעבודה ומה חסום" {...bind('prompt')} />
        </label>
      )}
      <label>
        שם (לא חובה)
        <input maxLength={80} dir="auto" {...bind('name')} />
      </label>
      <div className="orgfilter" role="group" aria-label="ימים">
        {DAYS.map((label, d) => (
          <button key={label} type="button" className={v.days.includes(d) ? 'on' : ''} aria-pressed={v.days.includes(d)} onClick={() => toggleDay(d)}>
            {label}
          </button>
        ))}
      </div>
      <label>
        שעה
        <input type="time" required {...bind('time')} />
      </label>
      <div className="orgfilter">
        <button type="submit" disabled={busy || !v.days.length}>שמור תזמון</button>
        <button type="button" onClick={onCancel}>ביטול</button>
      </div>
    </form>
  );
}

export default function SchedulesPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // null = closed, {} = new, a schedule = editing it. A draft arrives from the chat's "schedule this" button.
  const [editing, setEditing] = useState(() => takeDraft());
  const [confirming, setConfirming] = useState(null);
  const [open, setOpen] = useState(null); // { id, results }
  const [runningId, setRunningId] = useState(null);

  const reload = () => api('GET', '/api/schedules').then(setData);

  useEffect(() => {
    reload().catch((e) => setError(e.message));
    // Scheduled runs happen on the server; keep the list current.
    const timer = setInterval(() => reload().catch(() => {}), 30000);
    return () => clearInterval(timer);
  }, []);

  async function act(fn) {
    setBusy(true);
    setError('');
    try {
      await fn();
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const showResults = async (id) => setOpen({ id, results: await api('GET', `/api/schedules/${id}/results`) });

  const save = (values) =>
    act(async () => {
      if (editing.id) await api('PUT', `/api/schedules/${editing.id}`, values);
      else await api('POST', '/api/schedules', values);
      setEditing(null);
    });

  const runNow = (id) => {
    setRunningId(id);
    act(async () => {
      await api('POST', `/api/schedules/${id}/run`);
      await showResults(id);
    }).finally(() => setRunningId(null));
  };

  return (
    <section className="wide schedules">
      <a className="back" href="#/agent">← חזרה לסוכנים</a>
      <h1 className="pagetitle withsoldier"><Soldier as="schedules" size={56} />משימות מתוזמנות</h1>
      {error && <p className="err">⚠️ {error}</p>}
      {!data && !error && <p className="muted">טוען…</p>}

      {data && (editing ? (
        <Form
          key={editing.id ?? 'new'}
          initial={{ ...EMPTY, teamId: data.teams[0]?.id ?? '', ...editing }}
          teams={data.teams}
          busy={busy}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <div className="orgfilter">
          <button type="button" onClick={() => setEditing({})}>➕ תזמון חדש</button>
        </div>
      ))}

      {data?.schedules.length === 0 && !editing && <p className="muted">עוד אין תזמונים.</p>}

      {data?.schedules.map((s) => (
        <div key={s.id} className="card">
          <div className="progresshead">
            <h2><bdi>{s.name}</bdi></h2>
            <span className={`health ${s.enabled ? 'on_track' : 'watch'}`}>{s.enabled ? 'פעיל' : 'כבוי'}</span>
          </div>
          <div className="muted small">
            {KINDS[s.kind]}{s.teamName && ` · ${s.teamName}`} · ימים {s.days.map((d) => DAYS[d]).join(' ')} · בשעה {s.time}
            {s.mode !== data.mode && <span className="err"> · נוצר על {s.mode === 'live' ? 'נתונים אמיתיים' : 'נתוני דמה'}, ולא ירוץ במצב הנוכחי</span>}
          </div>
          {s.prompt && <p dir="auto">{s.prompt}</p>}
          <div className="muted small">
            {s.last ? `הרצה אחרונה: ${when(s.last.at)} ${s.last.ok ? '✅' : '⚠️ נכשלה'}` : 'עוד לא רץ'}
          </div>

          <div className="orgfilter">
            <button type="button" disabled={busy || s.running} onClick={() => runNow(s.id)}>
              {runningId === s.id || s.running ? 'מפיק…' : '▶ הרץ עכשיו'}
            </button>
            <button type="button" onClick={() => (open?.id === s.id ? setOpen(null) : act(() => showResults(s.id)))}>
              {open?.id === s.id ? 'הסתר תוצרים' : 'תוצרים'}
            </button>
            <button type="button" disabled={busy} onClick={() => act(() => api('PUT', `/api/schedules/${s.id}`, { enabled: !s.enabled }))}>
              {s.enabled ? 'כבה' : 'הדלק'}
            </button>
            <button type="button" onClick={() => setEditing(s)}>ערוך</button>
            {confirming === s.id ? (
              <>
                <span>למחוק גם את התוצרים?</span>
                <button type="button" disabled={busy} onClick={() => act(() => api('DELETE', `/api/schedules/${s.id}`))}>כן, למחוק</button>
                <button type="button" onClick={() => setConfirming(null)}>ביטול</button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(s.id)}>מחק</button>
            )}
          </div>

          {open?.id === s.id && (
            <div>
              {open.results.length === 0 && <p className="muted">אין עדיין תוצרים.</p>}
              {open.results.map((r, i) => (
                <details key={r.at} open={i === 0}>
                  <summary>
                    {when(r.at)} {r.ok ? '✅' : '⚠️'} {r.mode === 'mock' && <span className="muted">(נתוני דמה)</span>}
                  </summary>
                  {r.note && <p className="err small">{r.note}</p>}
                  {r.ok ? <Markdown text={r.markdown} /> : <p className="err">{r.error}</p>}
                </details>
              ))}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

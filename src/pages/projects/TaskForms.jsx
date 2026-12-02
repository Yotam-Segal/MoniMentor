import { useEffect, useState } from 'react';
import { api } from '../connections/api.js';

const useWritable = () => {
  const [writable, setWritable] = useState(false);
  useEffect(() => {
    api('GET', '/api/jira/writable').then((r) => setWritable(r.writable)).catch(() => {});
  }, []);
  return writable;
};

// Runs one request at a time and keeps its error.
const useAction = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
};

function Fields({ values, set, people, hasPoints }) {
  const bind = (key) => ({ value: values[key], onChange: (e) => set({ ...values, [key]: e.target.value }) });
  return (
    <>
      <label>
        כותרת
        <input required maxLength={255} dir="auto" {...bind('summary')} />
      </label>
      <label>
        תיאור
        <textarea dir="auto" {...bind('description')} />
      </label>
      <label>
        אחראי
        <select {...bind('assignee')}>
          <option value="">לא משויך</option>
          {people.map((p) => (
            <option key={p.accountId} value={p.accountId}>{p.name}</option>
          ))}
        </select>
      </label>
      <label>
        תאריך יעד
        <input type="date" {...bind('due')} />
      </label>
      {hasPoints && (
        <label>
          נקודות
          <input type="number" min="0" step="0.5" {...bind('points')} />
        </label>
      )}
    </>
  );
}

const EMPTY = { summary: '', description: '', assignee: '', due: '', points: '', type: '' };

export function NewTask({ project, onDone }) {
  const writable = useWritable();
  const { busy, error, run } = useAction();
  const [options, setOptions] = useState(null);
  const [values, setValues] = useState(EMPTY);
  const [note, setNote] = useState('');

  if (!writable) return null;

  const open = () =>
    run(async () => {
      const o = await api('GET', `/api/jira/projects/${project}/options`);
      setValues({ ...EMPTY, type: o.types.find((t) => /task|משימה/i.test(t.name))?.id ?? o.types[0]?.id ?? '' });
      setOptions(o);
      setNote('');
    });

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const made = await api('POST', '/api/jira/issues', { ...values, project });
      setOptions(null);
      setNote(made.warning ?? `נוצרה המשימה ${made.key}`);
      onDone();
    });
  };

  return (
    <div className="addmeeting">
      {!options ? (
        <div className="orgfilter calpick">
          <button type="button" disabled={busy} onClick={open}>{busy ? 'טוען…' : '➕ משימה חדשה'}</button>
          {note && <span className="muted small">{note}</span>}
        </div>
      ) : (
        <form className="connform" onSubmit={submit}>
          <label>
            סוג
            <select value={values.type} onChange={(e) => setValues({ ...values, type: e.target.value })}>
              {options.types.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
          <Fields values={values} set={setValues} people={options.people} hasPoints={options.hasPoints} />
          <div className="orgfilter">
            <button type="submit" disabled={busy}>{busy ? 'יוצר…' : 'צור ב-Jira'}</button>
            <button type="button" disabled={busy} onClick={() => setOptions(null)}>ביטול</button>
          </div>
        </form>
      )}
      {error && <p className="err">⚠️ {error}</p>}
    </div>
  );
}

const EDITABLE = ['summary', 'description', 'assignee', 'due', 'points'];

export function ManageTask({ taskKey, onDone }) {
  const writable = useWritable();
  const { busy, error, run } = useAction();
  const [data, setData] = useState(null); // as Jira has it now
  const [values, setValues] = useState(null);
  const [comment, setComment] = useState('');
  const [note, setNote] = useState('');

  if (!writable) return null;

  const load = async () => {
    const d = await api('GET', `/api/jira/issues/${taskKey}`);
    setData(d);
    setValues(Object.fromEntries(EDITABLE.map((k) => [k, String(d[k] ?? '')])));
  };
  // After any change: re-read the form and the page around it.
  const change = (method, path, body, message) =>
    run(async () => {
      const result = await api(method, `/api/jira/issues/${taskKey}${path}`, body);
      setNote(result.warning ?? message);
      await load();
      onDone();
    });

  if (!data) {
    return (
      <div className="orgfilter calpick">
        <button type="button" disabled={busy} onClick={() => run(load)}>{busy ? 'טוען…' : '✏️ ניהול המשימה ב-Jira'}</button>
        {error && <span className="err">⚠️ {error}</span>}
      </div>
    );
  }

  // Only what was changed is sent, so untouched rich text in Jira stays as it is.
  const changed = Object.fromEntries(EDITABLE.filter((k) => values[k] !== String(data[k] ?? '')).map((k) => [k, values[k]]));
  const dirty = Object.keys(changed).length > 0;

  return (
    <div className="card">
      <div className="progresshead">
        <h2>✏️ ניהול המשימה ב-Jira</h2>
        <span className="orgfilter"><button type="button" onClick={() => setData(null)}>סגור</button></span>
      </div>

      <div className="connform">
        <label>
          סטטוס (עכשיו: {data.status})
          <select value="" disabled={busy} onChange={(e) => change('POST', '/transition', { id: e.target.value }, 'הסטטוס עודכן')}>
            <option value="" disabled>העבר אל…</option>
            {data.transitions.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
      </div>

      <form
        className="connform"
        onSubmit={(e) => {
          e.preventDefault();
          change('PUT', '', changed, 'השינויים נשמרו');
        }}
      >
        <Fields values={values} set={setValues} people={data.people} hasPoints={data.hasPoints} />
        {'description' in changed && <span className="muted small">שמירת התיאור מחליפה עיצוב מיוחד שיש בו ב-Jira בטקסט רגיל.</span>}
        <div className="orgfilter">
          <button type="submit" disabled={busy || !dirty}>{busy ? 'שומר…' : 'שמור ב-Jira'}</button>
        </div>
      </form>

      <h3>💬 תגובות</h3>
      {data.comments.length === 0 && <p className="muted">אין תגובות.</p>}
      <ul className="plain">
        {data.comments.map((c) => (
          <li key={c.id}>
            <small className="muted">{c.author} · {c.date}</small>
            <div style={{ whiteSpace: 'pre-line' }}>{c.text}</div>
          </li>
        ))}
      </ul>
      <form
        className="connform"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api('POST', `/api/jira/issues/${taskKey}/comments`, { text: comment });
            setComment('');
            setNote('התגובה נוספה');
            await load();
          });
        }}
      >
        <label>
          תגובה חדשה
          <textarea required dir="auto" value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
        <div className="orgfilter">
          <button type="submit" disabled={busy || !comment.trim()}>הוסף תגובה</button>
        </div>
      </form>

      {note && <p className="muted">{note}</p>}
      {error && <p className="err">⚠️ {error}</p>}
    </div>
  );
}

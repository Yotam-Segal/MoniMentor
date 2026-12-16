import { useState } from 'react';
import { api, type HttpMethod } from '@/lib/api.ts';

export default function EditMeeting({ meeting, invitees, onClose, onSaved }) {
  const [m, setM] = useState(() => ({
    title: meeting.title,
    date: meeting.date,
    start: meeting.start,
    end: meeting.end,
    description: meeting.description ?? '',
    people: meeting.people,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const isNew = !meeting.id;

  const set = (key) => (e) => setM({ ...m, [key]: e.target.value });
  const toggle = (id) => () =>
    setM({
      ...m,
      people: m.people.includes(id) ? m.people.filter((p) => p !== id) : [...m.people, id],
    });
  // Someone who left the org may still be invited, and has to stay removable.
  const options = [
    ...invitees,
    ...meeting.attendees.filter((a) => !invitees.some((p) => p.id === a.id)),
  ];
  const badTime = m.end <= m.start;
  const ready = m.title.trim() && m.date && m.start && m.end && !badTime && m.people.length > 0;
  const url = isNew ? '/api/meetings' : `/api/meetings/${encodeURIComponent(meeting.id)}`;
  const method = isNew ? 'POST' : 'PUT';

  async function send(verb: HttpMethod, path: string, body?: { date?: string }) {
    setBusy(true);
    setError('');
    try {
      await api(verb, path, body);
      onSaved(body?.date);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  const field = (key, label, type = 'text', props = {}) => (
    <label>
      {label}
      <input type={type} value={m[key]} onChange={set(key)} {...props} />
    </label>
  );

  return (
    <form
      className="card connform addmeeting"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) send(method, url, m);
      }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <h2>{isNew ? '➕ פגישת דמה חדשה' : '✏️ עריכת פגישה'}</h2>
      {field('title', 'נושא', 'text', { dir: 'auto', maxLength: 120, autoFocus: true })}
      <div className="times">
        {field('date', 'תאריך', 'date')}
        {field('start', 'התחלה', 'time')}
        {field('end', 'סיום', 'time')}
      </div>
      {badTime && <span className="err small">שעת הסיום צריכה להיות אחרי שעת ההתחלה.</span>}
      <fieldset className="invitees">
        <legend>משתתפים ({m.people.length})</legend>
        {options.map((p) => (
          <label key={p.id}>
            <input type="checkbox" checked={m.people.includes(p.id)} onChange={toggle(p.id)} />
            {p.fullName}
          </label>
        ))}
      </fieldset>
      <label>
        תיאור קצר
        <textarea value={m.description} onChange={set('description')} maxLength={500} dir="auto" />
      </label>
      <div className="orgfilter">
        <button type="submit" disabled={!ready || busy}>
          {busy ? 'שומר…' : 'שמור'}
        </button>
        <button type="button" onClick={onClose}>
          ביטול
        </button>
        {meeting.edited && (
          <button type="button" disabled={busy} onClick={() => send('DELETE', `${url}/edit`)}>
            ↺ שחזר את המקור
          </button>
        )}
        {!isNew && !confirming && (
          <button type="button" disabled={busy} onClick={() => setConfirming(true)}>
            🗑️ מחק
          </button>
        )}
      </div>
      {confirming && (
        <div className="orgfilter">
          <span className="small">
            למחוק את הפגישה "{meeting.title}" ב-{meeting.date.split('-').reverse().join('.')} אצל כל
            המשתתפים?
          </span>
          <button type="button" disabled={busy} onClick={() => send('DELETE', url)}>
            כן, מחק
          </button>
          <button type="button" onClick={() => setConfirming(false)}>
            לא
          </button>
        </div>
      )}
      {error && <p className="err">⚠️ {error}</p>}
    </form>
  );
}

import { useState } from 'react';
import type { ConnectionStatus } from '@shared/types.ts';
import { api } from '@/lib/api.ts';
import { useOutlookDraft } from './useOutlookDraft.ts';

const pad = (n) => String(n).padStart(2, '0');
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// The fields of a prefilled "new event" screen in Outlook on the web. Nothing is saved until the user presses save
// there, so the system needs no write access to the calendar.
const draftFields = (m) => ({
  subject: m.title.trim(),
  startdt: `${m.date}T${m.start}:00`,
  enddt: `${m.date}T${m.end}:00`,
  to: m.guests.trim(),
  location: m.location.trim(),
  body: m.body.trim(),
});

const empty = () => ({
  title: '',
  date: localToday(),
  start: '10:00',
  end: '11:00',
  guests: '',
  location: '',
  body: '',
});

export default function AddMeeting({ onSynced }) {
  const draftLink = useOutlookDraft();
  const [open, setOpen] = useState(false);
  const [m, setM] = useState(empty);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => setM({ ...m, [key]: e.target.value });
  const badTime = m.end <= m.start;
  const ready = m.title.trim() && m.date && m.start && m.end && !badTime;

  async function sync() {
    setBusy(true);
    setError('');
    try {
      const status = await api<ConnectionStatus>('POST', '/api/connections/sync');
      const failed = status.sources.find((s) => s.error && s.isOutlook && s.isActive);
      if (failed) throw new Error(failed.error);
      onSynced();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="orgfilter calpick">
        <button
          type="button"
          onClick={() => {
            setM(empty());
            setSent(false);
            setError('');
            setOpen(true);
          }}
        >
          פגישה חדשה
        </button>
      </div>
    );
  }

  const field = (key, label, type = 'text', props = {}) => (
    <label>
      {label}
      <input type={type} value={m[key]} onChange={set(key)} {...props} />
    </label>
  );

  return (
    <div className="connform addmeeting">
      {field('title', 'נושא', 'text', { dir: 'auto' })}
      <div className="times">
        {field('date', 'תאריך', 'date')}
        {field('start', 'התחלה', 'time')}
        {field('end', 'סיום', 'time')}
      </div>
      {badTime && <span className="err small">שעת הסיום צריכה להיות אחרי שעת ההתחלה.</span>}
      {field('guests', 'מוזמנים (לא חובה, כתובות מופרדות בפסיקים)')}
      {field('location', 'מיקום (לא חובה)', 'text', { dir: 'auto' })}
      {field('body', 'פרטים (לא חובה)', 'text', { dir: 'auto' })}
      <div className="orgfilter">
        {ready ? (
          <a
            className="schedbtn"
            href={draftLink('meeting', draftFields(m))}
            target="_blank"
            rel="noreferrer"
            onClick={() => setSent(true)}
          >
            פתח ב-Outlook לשמירה
          </a>
        ) : (
          <button type="button" disabled>
            פתח ב-Outlook לשמירה
          </button>
        )}
        <button type="button" onClick={() => setOpen(false)}>
          סגור
        </button>
      </div>
      {sent && (
        <>
          <span className="muted small">
            לחצו "שמור" ב-Outlook, ואז סנכרנו. הקישור המפורסם של היומן עשוי להתעדכן באיחור.
          </span>
          <div className="orgfilter">
            <button type="button" disabled={busy} onClick={sync}>
              {busy ? 'מסנכרן…' : 'סנכרן יומן'}
            </button>
          </div>
        </>
      )}
      {error && <p className="err">{error}</p>}
    </div>
  );
}

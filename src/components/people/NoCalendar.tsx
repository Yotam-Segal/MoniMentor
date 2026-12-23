import { useState } from 'react';
import { api } from '@/lib/api.ts';
import { useOutlookDraft } from './useOutlookDraft.ts';

// Outlook has no "request access" API, so the request is an ordinary mail the user reviews and sends.
const accessRequest = (email: string, name: string) => ({
  to: email,
  subject: 'בקשה לשיתוף יומן Outlook',
  body: `היי ${name},\n\nאשמח אם תשתף/י איתי את יומן ה-Outlook שלך (צפייה בלבד): לוח שנה > שיתוף והרשאות > הוספת הכתובת שלי.\n\nתודה!`,
});

// Shown instead of a calendar that is not available.
export default function NoCalendar({ person, access, onChange }) {
  const draftLink = useOutlookDraft();
  const [email, setEmail] = useState(access.email ?? '');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('PUT', `/api/person/${person.id}/email`, { email });
      setEditing(false);
      onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (access.status === 'not-connected') {
    return (
      <p className="muted">
        {access.isMe ? 'לא חובר יומן.' : 'אין גישה ליומן.'} כדי לראות יומנים צריך לחבר את Exchange
        או Microsoft ב<a href="#/settings/connections">הגדרות החיבורים</a>.
      </p>
    );
  }

  const form = access.status === 'no-email' || editing;
  return (
    <div className="nocal">
      <strong>אין גישה ליומן</strong>
      {form ? (
        <form className="connform" onSubmit={save}>
          <label>
            כתובת המייל של {person.fullName}
            <input
              type="email"
              required
              value={email}
              list="shared-owners"
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <datalist id="shared-owners">
            {access.known.map((c) => (
              <option key={c.email} value={c.email}>
                {c.owner}
              </option>
            ))}
          </datalist>
          <div className="orgfilter">
            <button type="submit" disabled={busy}>
              {busy ? 'בודק…' : 'שמור ובדוק'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <span className="muted">היומן של {access.email} לא זמין לך.</span>
          <div className="orgfilter">
            <a
              className="schedbtn"
              href={draftLink('mail', accessRequest(access.email, person.fullName))}
              target="_blank"
              rel="noreferrer"
            >
              בקש הרשאה
            </a>
            <button type="button" onClick={() => setEditing(true)}>
              שנה כתובת
            </button>
          </div>
          <span className="muted small">
            נפתחת טיוטה ב-Outlook, ואתם שולחים אותה. אחרי השיתוף לחצו "סנכרן עכשיו" בהגדרות
            החיבורים.
          </span>
        </>
      )}
      {error && <p className="err">{error}</p>}
    </div>
  );
}

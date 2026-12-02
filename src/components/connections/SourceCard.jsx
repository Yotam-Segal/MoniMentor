import { useState } from 'react';
import { api } from '../../lib/api.js';

const FORMS = {
  jira: {
    help: (
      <>
        טוקן יוצרים ב-
        <a href="https://id.atlassian.com/manage-profile/security/api-tokens" target="_blank" rel="noreferrer">Atlassian API tokens</a>.
      </>
    ),
    fields: [
      { key: 'baseUrl', label: 'כתובת האתר', placeholder: 'https://your-company.atlassian.net', required: true },
      { key: 'email', label: 'אימייל', required: true },
      { key: 'token', label: 'API token', secret: true, required: true },
      { key: 'projects', label: 'מפתחות ספרינט (לא חובה, מופרדים בפסיקים)', placeholder: 'ABC,XYZ' },
    ],
  },
  github: {
    help: (
      <>
        <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noreferrer">Fine-grained token</a> עם
        הרשאות Contents ו-Metadata לקריאה בלבד.
      </>
    ),
    fields: [
      { key: 'token', label: 'Token', secret: true, required: true },
      { key: 'repos', label: 'מאגרים (לא חובה, owner/repo מופרדים בפסיקים)' },
    ],
  },
  calendar: {
    help: <>ב-Outlook: הגדרות ← לוח שנה ← לוחות שנה משותפים ← פרסום לוח שנה ← "כל הפרטים" ← קישור ICS.</>,
    fields: [{ key: 'url', label: 'קישור ICS (סוד – מי שמחזיק בו רואה את היומן)', secret: true, required: true }],
  },
};

// Microsoft has no form of secrets: the user signs in on Microsoft's own page with a one-time code.
const MICROSOFT_HELP = (
  <>
    נדרש Client ID של אפליקציה שרשמתם ב-
    <a href="https://entra.microsoft.com" target="_blank" rel="noreferrer">Microsoft Entra</a> (חשבונות אישיים, עם Allow public
    client flows).
  </>
);

const when = (iso) => new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });

// One source: the connection form while disconnected, its state and a disconnect button once connected.
export default function SourceCard({ source, login, onChange }) {
  const microsoft = source.id === 'microsoft';
  const form = microsoft
    ? { help: MICROSOFT_HELP, fields: [{ key: 'clientId', label: 'Application (client) ID', required: true }] }
    : FORMS[source.id];
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  async function run(method, body, path = '') {
    setBusy(true);
    setError('');
    try {
      const status = await api(method, `/api/connections/${source.id}${path}`, body);
      setValues({});
      setConfirming(false);
      onChange(status);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const submit = (e) => {
    e.preventDefault();
    if (microsoft) run('POST', { clientId: values.clientId }, '/login');
    else run('PUT', { values });
  };

  return (
    <div className="card">
      <div className="progresshead">
        <h2>{source.label}</h2>
        <span className={`health ${source.error ? 'at_risk' : source.configured && source.syncedAt ? 'on_track' : 'watch'}`}>
          {source.error ? 'שגיאת סנכרון' : !source.configured ? 'לא מחובר' : source.syncedAt ? 'מחובר' : 'מוגדר, טרם נבדק'}
        </span>
      </div>

      {source.configured ? (
        <>
          <div className="muted small">{source.hint}</div>
          <p>
            {source.summary ?? 'עוד לא סונכרן'}
            {source.syncedAt && <span className="muted small"> · סונכרן {when(source.syncedAt)}</span>}
          </p>
          {source.error && <p className="err small">{source.error}</p>}
          {source.details && (
            <>
              <h3>לוחות שנה ששותפו איתי ({source.details.length})</h3>
              {source.details.length === 0 && <p className="muted">אף אחד עוד לא שיתף איתך יומן.</p>}
              <ul>
                {source.details.map((c) => (
                  <li key={`${c.email}-${c.name}`}>
                    {c.owner} · {c.name} <span className="muted small">{c.email}</span>
                    {c.error && <span className="err small"> לא ניתן לקרוא</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="orgfilter">
            {confirming ? (
              <>
                <span>לנתק? הפרטים והנתונים שנמשכו יימחקו מהמחשב.</span>
                <button type="button" disabled={busy} onClick={() => run('DELETE')}>כן, לנתק</button>
                <button type="button" disabled={busy} onClick={() => setConfirming(false)}>ביטול</button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)}>התנתק</button>
            )}
          </div>
        </>
      ) : microsoft && login && !login.error ? (
        <div>
          <p>
            1. פתחו את{' '}
            <a href={login.url} target="_blank" rel="noreferrer">{login.url}</a>
            <br />
            2. הזינו את הקוד <strong dir="ltr">{login.userCode}</strong> ואשרו.
          </p>
          <p className="muted small">ממתין לאישור… המסך יתעדכן לבד.</p>
          <div className="orgfilter">
            <button type="button" disabled={busy} onClick={() => run('DELETE', undefined, '/login')}>ביטול</button>
          </div>
        </div>
      ) : (
        <form className="connform" onSubmit={submit}>
          <div className="muted small">{form.help}</div>
          {form.fields.map((f) => (
            <label key={f.key}>
              {f.label}
              <input
                type={f.secret ? 'password' : 'text'}
                dir="ltr"
                autoComplete={f.secret ? 'new-password' : 'off'}
                placeholder={f.placeholder}
                required={f.required}
                value={values[f.key] ?? ''}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            </label>
          ))}
          <div className="orgfilter">
            <button type="submit" disabled={busy}>{busy ? 'מתחבר ומושך נתונים…' : 'התחבר'}</button>
          </div>
        </form>
      )}
      {error && <p className="err">⚠️ {error}</p>}
      {microsoft && !source.configured && login?.error && <p className="err">⚠️ {login.error}</p>}
    </div>
  );
}

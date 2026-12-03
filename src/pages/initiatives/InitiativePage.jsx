import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { HEALTH_LABEL } from '../../components/projects/ProjectHealth.jsx';
import { TaskLink } from '../../components/projects/TaskLink.jsx';

const fmtDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });

export default function InitiativePage({ id }) {
  const [page, setPage] = useState(null);
  const [form, setForm] = useState(null); // name and description as typed
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const url = `/api/initiatives/${id}`;

  const typed = (x) => ({ name: x.name, description: x.description });

  useEffect(() => {
    api('GET', url)
      .then((d) => {
        setPage(d);
        setForm(typed(d.initiative));
      })
      .catch((e) => setError(e.message));
  }, [url]);

  async function run(fn) {
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const back = <a className="back" href="#/initiatives">← חזרה לפרויקטים</a>;
  if (!page) {
    return (
      <section className="wide">
        {back}
        {error ? <p className="err">⚠️ {error}</p> : <p className="muted">טוען…</p>}
      </section>
    );
  }

  const { initiative: x, allSprints, allWorlds, allRepos, commits } = page;
  const dirty = form.name !== x.name || form.description !== x.description;
  const linked = { sprints: x.sprints.map((s) => s.id), worlds: x.worlds.map((w) => w.id), repos: x.repos };

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const next = await api('PUT', url, form);
      setPage(next);
      setForm(typed(next.initiative));
      setSaved(true);
    });
  };
  // Links are saved on their own, leaving unsaved typing in place.
  const link = (kind, value, on) => run(async () => {
    const rest = linked[kind].filter((v) => v !== value);
    setPage(await api('PUT', url, { [kind]: on ? [...rest, value] : rest }));
  });
  const remove = () => run(async () => {
    await api('DELETE', url);
    window.location.hash = '#/initiatives';
  });

  const box = (kind, value) => (
    <input type="checkbox" checked={linked[kind].includes(value)} disabled={busy} onChange={(e) => link(kind, value, e.target.checked)} />
  );

  return (
    <section className="wide">
      {back}
      <h1 className="pagetitle">🗂️ {x.name}</h1>
      {error && <p className="err">⚠️ {error}</p>}

      <form className="card connform addmeeting worldform" onSubmit={save}>
        <h2>פרטי הפרויקט</h2>
        <label>
          שם
          <input dir="auto" maxLength={80} value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setSaved(false); }} />
        </label>
        <label>
          תיאור
          <textarea dir="auto" rows={4} maxLength={5000} value={form.description} onChange={(e) => { setForm({ ...form, description: e.target.value }); setSaved(false); }} />
        </label>
        <div className="orgfilter">
          <button type="submit" disabled={busy || !dirty || !form.name.trim()}>שמור</button>
          {dirty && <button type="button" onClick={() => setForm(typed(x))}>בטל שינויים</button>}
          {saved && !dirty && <span className="muted small">✓ נשמר</span>}
        </div>
      </form>

      <div className="card addmeeting">
        <h2>🚀 ספרינטים</h2>
        {allSprints.length === 0 && <p className="muted">אין ספרינטים להצגה.</p>}
        {allSprints.length > 0 && (
          <fieldset className="invitees">
            <legend>סמנו את הספרינטים של הפרויקט</legend>
            {allSprints.map((s) => (
              <label key={s.id}>
                {box('sprints', s.id)}
                {s.name}
                {linked.sprints.includes(s.id) && (
                  <>
                    <span className={`health ${s.health}`}>{HEALTH_LABEL[s.health]}</span>
                    <small className="muted">{s.progress}% · {s.donePoints}/{s.totalPoints} נק׳</small>
                    <a className="worldlink" href={`#/project/${s.id}`}>פתח ←</a>
                  </>
                )}
              </label>
            ))}
          </fieldset>
        )}
      </div>

      <div className="card addmeeting">
        <h2>🌍 עולמות תוכן</h2>
        {allWorlds.length === 0 && <p className="muted">עוד אין עולמות תוכן. <a href="#/worlds">ליצירת עולם</a></p>}
        {allWorlds.length > 0 && (
          <fieldset className="invitees">
            <legend>סמנו את עולמות התוכן של הפרויקט</legend>
            {allWorlds.map((w) => (
              <label key={w.id}>
                {box('worlds', w.id)}
                {w.name}
                <a className="worldlink" href={`#/world/${w.id}`}>פתח ←</a>
              </label>
            ))}
          </fieldset>
        )}
      </div>

      <div className="card addmeeting">
        <h2>💻 פרויקטים מה-Git</h2>
        {allRepos.length === 0 && <p className="muted">לא נמצאו מאגרים. <a href="#/connections">לחיבור GitHub</a></p>}
        {allRepos.length > 0 && (
          <fieldset className="invitees">
            <legend>סמנו את המאגרים הרלוונטיים לפרויקט</legend>
            {allRepos.map((r) => (
              <label key={r.name}>
                {box('repos', r.name)}
                <bdi>{r.name}</bdi>
                <small className="muted">{r.commits ? `${r.commits} קומיטים · אחרון ${fmtDate(r.last)}` : 'אין קומיטים אחרונים'}</small>
              </label>
            ))}
          </fieldset>
        )}
        {commits.length > 0 && (
          <>
            <h3>פעילות אחרונה במאגרים המקושרים</h3>
            <ul className="plain">
              {commits.map((c) => (
                <li key={`${c.repo}-${c.hash}`} className="commit">
                  <code>{c.hash}</code> <bdi>{c.message}</bdi>
                  <small className="muted"> · <bdi>{c.repo}</bdi> · {c.authorName} · {fmtDate(c.date)}{c.ticket && <> · <TaskLink id={c.ticket} /></>}</small>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="orgfilter">
        {confirming ? (
          <>
            <strong>למחוק את הפרויקט? הספרינטים, העולמות והמאגרים עצמם לא יימחקו.</strong>
            <button type="button" disabled={busy} onClick={remove}>כן, למחוק</button>
            <button type="button" onClick={() => setConfirming(false)}>ביטול</button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => setConfirming(true)}>🗑️ מחק פרויקט</button>
        )}
      </div>
    </section>
  );
}

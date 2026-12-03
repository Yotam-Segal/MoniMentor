import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

const names = (items) => items.map((x) => x.name).join(', ') || '—';

export default function InitiativesPage() {
  const [list, setList] = useState(null);
  const [name, setName] = useState(null); // not null while a new project is being named
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api('GET', '/api/initiatives').then(setList).catch((e) => setError(e.message));
  }, []);

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { initiative } = await api('POST', '/api/initiatives', { name });
      window.location.hash = `#/initiative/${initiative.id}`;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="wide">
      <h1 className="pagetitle">פרויקטים</h1>
      <p className="muted">כל פרויקט מחבר בין ספרינטים, עולמות תוכן ומאגרי Git.</p>
      <div className="orgfilter">
        <button type="button" className={name === null ? '' : 'on'} onClick={() => { setError(''); setName(name === null ? '' : null); }}>➕ פרויקט חדש</button>
      </div>
      {name !== null && (
        <form className="card connform addmeeting" onSubmit={create}>
          <label>
            שם הפרויקט
            <input dir="auto" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="orgfilter">
            <button type="submit" disabled={busy || !name.trim()}>צור</button>
            <button type="button" onClick={() => setName(null)}>ביטול</button>
          </div>
        </form>
      )}
      {error && <p className="err">⚠️ {error}</p>}
      {!list && !error && <p className="muted">טוען…</p>}
      {list?.length === 0 && <p className="muted">עוד אין פרויקטים.</p>}
      <div className="grid2">
        {list?.map((x) => (
          <a key={x.id} className="card worldcard" href={`#/initiative/${x.id}`}>
            <h2>{x.name}</h2>
            <p className="muted excerpt" dir="auto">{x.description || 'אין עדיין תיאור'}</p>
            <small className="muted">🚀 ספרינטים: {names(x.sprints)}</small>
            <small className="muted">🌍 עולמות תוכן: {names(x.worlds)}</small>
            <small className="muted">💻 מאגרי Git: <bdi>{x.repos.join(', ') || '—'}</bdi></small>
          </a>
        ))}
      </div>
    </section>
  );
}

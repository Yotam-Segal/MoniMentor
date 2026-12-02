import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

export default function WorldsPage() {
  const [worlds, setWorlds] = useState(null);
  const [name, setName] = useState(null); // not null while a new world is being named
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api('GET', '/api/worlds').then(setWorlds).catch((e) => setError(e.message));
  }, []);

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { world } = await api('POST', '/api/worlds', { name });
      window.location.hash = `#/world/${world.id}`;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="wide">
      <h1 className="pagetitle">עולמות תוכן</h1>
      <p className="muted">הידע שמאחורי הפרויקטים. הסוכנים משתמשים בעולמות שמקושרים לפרויקט כדי להחליט ולענות על שאלות.</p>
      <div className="orgfilter">
        <button type="button" className={name === null ? '' : 'on'} onClick={() => { setError(''); setName(name === null ? '' : null); }}>➕ עולם תוכן חדש</button>
      </div>
      {name !== null && (
        <form className="card connform addmeeting" onSubmit={create}>
          <label>
            שם העולם
            <input dir="auto" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="למשל: תשתיות ואבטחה" />
          </label>
          <div className="orgfilter">
            <button type="submit" disabled={busy || !name.trim()}>צור</button>
            <button type="button" onClick={() => setName(null)}>ביטול</button>
          </div>
        </form>
      )}
      {error && <p className="err">⚠️ {error}</p>}
      {!worlds && !error && <p className="muted">טוען…</p>}
      {worlds?.length === 0 && <p className="muted">עוד אין עולמות תוכן.</p>}
      <div className="grid2">
        {worlds?.map((w) => (
          <a key={w.id} className="card worldcard" href={`#/world/${w.id}`}>
            <h2>{w.name}</h2>
            <p className="muted excerpt" dir="auto">{w.description || 'אין עדיין תיאור'}</p>
            <small className="muted">
              {w.files.length} קבצים · {w.projects.length ? w.projects.map((p) => p.name).join(', ') : 'לא מקושר לפרויקט'}
            </small>
          </a>
        ))}
      </div>
    </section>
  );
}

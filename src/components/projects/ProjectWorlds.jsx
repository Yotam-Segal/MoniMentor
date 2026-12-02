import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

// The content worlds of one project, linked and unlinked from the project's side.
export default function ProjectWorlds({ projectId }) {
  const [worlds, setWorlds] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const url = `/api/project/${projectId}/worlds`;

  useEffect(() => {
    api('GET', url).then(setWorlds).catch((e) => setError(e.message));
  }, [url]);

  async function link(id, linked) {
    setBusy(true);
    setError('');
    try {
      setWorlds(await api('PUT', `${url}/${id}`, { linked }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card addmeeting">
      <h2>🌍 עולמות תוכן</h2>
      {error && <p className="err">⚠️ {error}</p>}
      {worlds?.length === 0 && <p className="muted">עוד אין עולמות תוכן. <a href="#/worlds">ליצירת עולם</a></p>}
      {worlds?.length > 0 && (
        <fieldset className="invitees">
          <legend>הסוכנים של הספרינט משתמשים בעולמות המסומנים ובעולמות של הפרויקטים שלו</legend>
          {worlds.map((w) => (
            <label key={w.id}>
              <input type="checkbox" checked={w.linked} disabled={busy} onChange={(e) => link(w.id, e.target.checked)} />
              {w.name}
              {w.via.length > 0 && <small className="muted">(בשימוש דרך פרויקט: {w.via.map((i) => i.name).join(', ')})</small>}
              <a className="worldlink" href={`#/world/${w.id}`}>פתח ←</a>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import type { ProjectWorld } from '@shared/types.ts';

// The content worlds of one project, linked and unlinked from the project's side.
export default function ProjectWorlds({ projectId }: { projectId: string }) {
  const url = `/api/project/${projectId}/worlds`;
  const { data: worlds, setData: setWorlds, error: loadError } = useApi<ProjectWorld[]>(url);
  const [busy, setBusy] = useState(false);
  const [actionError, setError] = useState('');
  const error = actionError || loadError;

  async function link(id: string, linked: boolean) {
    setBusy(true);
    setError('');
    try {
      setWorlds(await api<ProjectWorld[]>('PUT', `${url}/${id}`, { linked }));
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
      {worlds?.length === 0 && (
        <p className="muted">
          עוד אין עולמות תוכן. <a href="#/worlds">ליצירת עולם</a>
        </p>
      )}
      {worlds?.length > 0 && (
        <fieldset className="invitees">
          <legend>הסוכנים של הספרינט משתמשים בעולמות המסומנים ובעולמות של הפרויקטים שלו</legend>
          {worlds.map((w) => (
            <label key={w.id}>
              <input
                type="checkbox"
                checked={w.linked}
                disabled={busy}
                onChange={(e) => link(w.id, e.target.checked)}
              />
              {w.name}
              {w.via.length > 0 && (
                <small className="muted">
                  (בשימוש דרך פרויקט: {w.via.map((i) => i.name).join(', ')})
                </small>
              )}
              <a className="worldlink" href={`#/world/${w.id}`}>
                פתח ←
              </a>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

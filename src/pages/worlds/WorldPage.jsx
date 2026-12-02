import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import LinkedInitiatives from '../../components/initiatives/LinkedInitiatives.jsx';

const ACCEPT = '.pdf,.docx,.txt,.md,.markdown,.csv,.tsv,.json,.yaml,.yml,.xml,.html,.log,.sql,.js,.jsx,.ts,.tsx,.py,.java,.cs,.sh,.ini,.conf,.toml';
const MAX_BYTES = 10 * 1024 * 1024;
const sizeLabel = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const fmtDate = (iso) => new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });

async function upload(worldId, file) {
  const res = await fetch(`/api/worlds/${worldId}/files?name=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `שגיאה ${res.status}`);
  return data;
}

export default function WorldPage({ id }) {
  const [page, setPage] = useState(null);
  const [form, setForm] = useState(null); // name and description as typed
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(''); // the file being uploaded
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState([]);
  const [confirming, setConfirming] = useState(''); // a file id, or 'world'
  const [over, setOver] = useState(false);
  const picker = useRef(null);
  const url = `/api/worlds/${id}`;

  const typed = (world) => ({ name: world.name, description: world.description });

  useEffect(() => {
    api('GET', url)
      .then((d) => {
        setPage(d);
        setForm(typed(d.world));
      })
      .catch((e) => setErrors([e.message]));
  }, [url]);

  async function run(fn) {
    setBusy(true);
    setErrors([]);
    setSaved(false);
    try {
      await fn();
    } catch (e) {
      setErrors([e.message]);
    } finally {
      setBusy(false);
    }
  }

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const next = await api('PUT', url, form);
      setPage(next);
      setForm(typed(next.world));
      setSaved(true);
    });
  };
  // Linking and files are saved on their own, leaving unsaved typing in place.
  const link = (projectId, on) => run(async () => {
    const ids = page.world.projects.map((p) => p.id).filter((p) => p !== projectId);
    setPage(await api('PUT', url, { projects: on ? [...ids, projectId] : ids }));
  });
  const removeFile = (fileId) => run(async () => {
    setPage(await api('DELETE', `${url}/files/${fileId}`));
    setConfirming('');
  });
  const removeWorld = () => run(async () => {
    await api('DELETE', url);
    window.location.hash = '#/worlds';
  });

  async function addFiles(files) {
    if (busy || !files.length) return;
    setBusy(true);
    setErrors([]);
    const failed = [];
    for (const file of files) {
      setReading(file.name);
      try {
        if (file.size > MAX_BYTES) throw new Error('הקובץ גדול מ-10MB');
        setPage(await upload(id, file));
      } catch (e) {
        failed.push(`${file.name}: ${e.message}`);
      }
    }
    setReading('');
    setErrors(failed);
    setBusy(false);
  }

  if (!page) {
    return (
      <section className="wide">
        <a className="back" href="#/worlds">← חזרה לעולמות התוכן</a>
        {errors.length ? <p className="err">⚠️ {errors[0]}</p> : <p className="muted">טוען…</p>}
      </section>
    );
  }

  const { world, allProjects, tooLong } = page;
  const dirty = form.name !== world.name || form.description !== world.description;
  const isLinked = (projectId) => world.projects.some((p) => p.id === projectId);

  return (
    <section className="wide">
      <a className="back" href="#/worlds">← חזרה לעולמות התוכן</a>
      <h1 className="pagetitle">🌍 {world.name}</h1>
      {errors.map((e) => <p key={e} className="err">⚠️ {e}</p>)}

      <form className="card connform addmeeting worldform" onSubmit={save}>
        <h2>תיאור העולם</h2>
        <label>
          שם
          <input dir="auto" maxLength={80} value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setSaved(false); }} />
        </label>
        <label>
          תיאור
          <textarea
            dir="auto" rows={9} maxLength={20000} value={form.description}
            onChange={(e) => { setForm({ ...form, description: e.target.value }); setSaved(false); }}
            placeholder="מה התחום, מושגים חשובים, כללים והחלטות שכדאי שהסוכנים יכירו"
          />
        </label>
        <div className="orgfilter">
          <button type="submit" disabled={busy || !dirty || !form.name.trim()}>שמור</button>
          {dirty && <button type="button" onClick={() => setForm(typed(world))}>בטל שינויים</button>}
          {saved && !dirty && <span className="muted small">✓ נשמר</span>}
        </div>
      </form>

      <div className="card">
        <h2>📎 קבצים שמסבירים את העולם</h2>
        <div
          className={`dropzone ${over ? 'over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); addFiles([...e.dataTransfer.files]); }}
        >
          <button type="button" disabled={busy} onClick={() => picker.current.click()}>➕ הוספת קבצים</button>
          <small className="muted">או גררו לכאן. PDF, Word (docx) וקובצי טקסט, עד 10MB. קריאת PDF נעשית על ידי המודל.</small>
          <input ref={picker} type="file" multiple hidden accept={ACCEPT} onChange={(e) => { addFiles([...e.target.files]); e.target.value = ''; }} />
        </div>
        {reading && (
          <div className="progresslog" role="status">
            <ol><li className="running"><span className="spinner" />מעלה וקורא את „{reading}”…</li></ol>
          </div>
        )}
        {world.files.length === 0 && <p className="muted">עוד אין קבצים.</p>}
        <ul className="plain filelist">
          {world.files.map((f) => (
            <li key={f.id}>
              <span>
                <a href={`${url}/files/${f.id}`} download={f.name}><bdi>{f.name}</bdi></a>
                <small className="muted"> · {sizeLabel(f.size)} · {fmtDate(f.addedAt)}{f.cut ? ' · נשמר רק חלק מהטקסט' : ''}</small>
              </span>
              <span className="orgfilter">
                {confirming === f.id ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => removeFile(f.id)}>כן, מחק</button>
                    <button type="button" onClick={() => setConfirming('')}>לא</button>
                  </>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setConfirming(f.id)}>מחק</button>
                )}
              </span>
            </li>
          ))}
        </ul>
        {tooLong && <p className="muted small">יש כאן הרבה טקסט: בכל בקשה הסוכנים קוראים רק חלק מהקבצים הארוכים.</p>}
      </div>

      <LinkedInitiatives query={`world=${id}`} />

      <div className="card addmeeting">
        <h2>🚀 ספרינטים מקושרים</h2>
        <fieldset className="invitees">
          <legend>הסוכנים של הספרינטים המסומנים ישתמשו בעולם הזה</legend>
          {allProjects.map((p) => (
            <label key={p.id}>
              <input type="checkbox" checked={isLinked(p.id)} disabled={busy} onChange={(e) => link(p.id, e.target.checked)} />
              {p.name}
            </label>
          ))}
        </fieldset>
        {world.projects.length > 0 && (
          <p className="small">
            {world.projects.map((p) => <a key={p.id} className="worldlink" href={`#/project/${p.id}`}>{p.name} ←</a>)}
          </p>
        )}
      </div>

      <div className="orgfilter">
        {confirming === 'world' ? (
          <>
            <strong>למחוק את העולם ואת הקבצים שלו? אי אפשר לשחזר.</strong>
            <button type="button" disabled={busy} onClick={removeWorld}>כן, למחוק</button>
            <button type="button" onClick={() => setConfirming('')}>ביטול</button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => setConfirming('world')}>🗑️ מחק עולם תוכן</button>
        )}
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import CustomChart from './CustomChart.jsx';
import BuildProgress from './BuildProgress.jsx';

// The graphs of a screen: the built-in ones (passed in as `builtins`) and those added in words. `url` is where the
// screen's choices are saved; with `addedFirst` the added ones are shown above the built-in ones.
export default function Dashboard({ url, version, builtins, addedFirst, legend, example }) {
  const [board, setBoard] = useState(null);
  const [panel, setPanel] = useState(''); // '', 'add' or 'choose'
  const [request, setRequest] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [steps, setSteps] = useState(null); // not null while a graph is being built
  const building = steps !== null;

  useEffect(() => {
    api('GET', url).then(setBoard).catch((e) => setError(e.message));
  }, [url, version]);

  async function send(method, path, body) {
    setBusy(true);
    setError('');
    try {
      setBoard(await api(method, url + path, body));
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSteps([]);
    try {
      setBoard(await buildGraph(url, request, (step) => setSteps((s) => [...s, step])));
      setRequest('');
      setPanel('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSteps(null);
      setBusy(false);
    }
  };
  const show = (id, visible) => send('PUT', `/${id}`, { visible });
  const toggle = (name) => () => {
    setError('');
    setPanel(panel === name ? '' : name);
  };

  // Without the saved choices the built-in graphs are all shown.
  const shownBuiltins = board ? board.builtins.filter((b) => b.visible) : Object.keys(builtins).map((id) => ({ id }));
  const widgets = board?.widgets ?? [];
  const shown = widgets.filter((w) => w.visible);

  const added = shown.map((w) => (
    <Widget key={w.id} widget={w} busy={busy} onHide={() => show(w.id, false)} onDelete={() => send('DELETE', `/${w.id}`)} />
  ));

  return (
    <>
      {board && (
        <div className="orgfilter calpick">
          <button type="button" disabled={building} className={panel === 'add' ? 'on' : ''} onClick={toggle('add')}>➕ הוספת גרף</button>
          <button type="button" disabled={building} className={panel === 'choose' ? 'on' : ''} onClick={toggle('choose')}>⚙️ בחירת גרפים</button>
        </div>
      )}

      {panel === 'add' && (
        <form className="card connform addmeeting" onSubmit={add}>
          <label>
            מה להציג בגרף?
            <input
              dir="auto" autoFocus maxLength={300} disabled={building} value={request} onChange={(e) => setRequest(e.target.value)}
              placeholder={`למשל: ${example}`}
            />
          </label>
          {!board.canCreate && <span className="err small">כדי ליצור גרפים צריך ANTHROPIC_API_KEY בקובץ .env</span>}
          <div className="orgfilter">
            <button type="submit" disabled={busy || !request.trim() || !board.canCreate}>{building ? 'בונה את הגרף…' : 'בנה ושמור'}</button>
            <button type="button" disabled={busy} onClick={() => setPanel('')}>ביטול</button>
          </div>
          {building && <BuildProgress steps={steps} />}
        </form>
      )}

      {panel === 'choose' && (
        <div className="card addmeeting">
          <fieldset className="invitees">
            <legend>{legend}</legend>
            {[...board.builtins.filter((b) => builtins[b.id]), ...widgets.map((w) => ({ id: w.id, title: w.spec.title, visible: w.visible }))].map((g) => (
              <label key={g.id}>
                <input type="checkbox" checked={g.visible} disabled={busy} onChange={(e) => show(g.id, e.target.checked)} />
                {g.title}
              </label>
            ))}
          </fieldset>
        </div>
      )}

      {error && <p className="err">⚠️ {error}</p>}

      <div className="grid2 dashgrid">
        {addedFirst && added}
        {shownBuiltins.map((b) => builtins[b.id])}
        {!addedFirst && added}
      </div>
    </>
  );
}

// The server answers with one JSON line per step, and last the new screen or an error.
async function buildGraph(url, request, onStep) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request }) });
  if (!res.ok || !res.body) throw new Error(`שגיאה ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new Error('החיבור נקטע לפני שהגרף נשמר. רעננו את הדף ובדקו אם הוא נוסף.');
    const lines = (buffer + value).split('\n');
    buffer = lines.pop();
    for (const line of lines.filter(Boolean)) {
      const message = JSON.parse(line);
      if (message.error) throw new Error(message.error);
      if (message.board) return message.board;
      onStep(message.step);
    }
  }
}

function Widget({ widget, busy, onHide, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className={`card ${widget.spec.chart === 'list' ? 'fullrow' : ''}`}>
      <div className="widgethead">
        <h2>{widget.spec.title}</h2>
        {confirming ? (
          <span>
            <button type="button" disabled={busy} onClick={onDelete}>כן, מחק</button>
            <button type="button" onClick={() => setConfirming(false)}>לא</button>
          </span>
        ) : (
          <span>
            <button type="button" disabled={busy} onClick={onHide}>הסתר</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(true)}>מחק</button>
          </span>
        )}
      </div>
      <CustomChart spec={widget.spec} data={widget.data} />
      <p className="muted small asked">הבקשה: {widget.request}</p>
    </div>
  );
}

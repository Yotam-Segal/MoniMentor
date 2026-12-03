import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import Soldier from '../../components/ui/Soldier.jsx';
import Loader from '../../components/ui/Loader.jsx';
import IdeaPlan from '../../components/idea/IdeaPlan.jsx';

// "צור רעיון": walks the user from an idea to a work plan. The draft lives in the browser, and nothing is
// created in the system before the approval in the last step.
const STEPS = [
  { title: 'הרעיון', say: 'ספרו לי על הרעיון: איזו בעיה הוא פותר, למי, ואיך נראית הצלחה. כמה משפטים מספיקים, ומשם נתקדם יחד.' },
  { title: 'פרויקט', say: 'ככה הייתי מגדיר את הפרויקט. שנו כל דבר שלא מדויק, וחשבו על השאלות הפתוחות.' },
  { title: 'עולם תוכן', say: 'עולם תוכן הוא הידע שהסוכנים יכירו כשיעבדו על הפרויקט. בחרו עולמות קיימים, פתחו חדש, או גם וגם.' },
  { title: 'ספרינט', say: 'עכשיו הספרינט הראשון: מה הוא מספק, מי אחראי עליו ומתי הוא מסתיים.' },
  { title: 'משימות', say: 'פירקתי את הספרינט למשימות. אפשר לערוך, למחוק ולהוסיף.' },
  { title: 'חלוקה לאנשים', say: 'נחלק את המשימות לפי תפקיד, כישורים והזמן הפנוי ביומן. ההחלטה הסופית שלכם.' },
  { title: 'תוכנית עבודה', say: 'זו התוכנית. אחרי האישור ייווצרו במערכת הפרויקט, עולם התוכן, הספרינט והמשימות.' },
];
const LAST = STEPS.length - 1;

const EMPTY = {
  step: 0,
  reached: 0,
  idea: '',
  project: { name: '', description: '', goal: '' },
  questions: [],
  worldIds: [],
  suggestedWorlds: [],
  newWorld: { on: false, name: '', description: '' },
  sprint: { name: '', description: '', ownerId: '', start: '', target: '', phase: 'POC' },
  tasks: [],
  iteration: 'Backlog',
  created: null,
};

const KEY = 'mm.ideaDraft';
const loadDraft = () => {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return EMPTY;
  }
};
const storeDraft = (draft) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* the draft just does not survive a reload */
  }
};
const hoursPerPoint = () => {
  try {
    return Number(localStorage.getItem('mm.hoursPerPoint')) || 4;
  } catch {
    return 4;
  }
};

const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const within = (d, start, target) => (!d || d > target ? target : d < start ? start : d);
const newId = () => Math.random().toString(36).slice(2, 10);

// What has to be filled in before moving on from each step.
const missing = (d) => [
  d.idea.trim().length < 10 && 'תארו את הרעיון בכמה מילים',
  !d.project.name.trim() && 'לפרויקט צריך שם',
  d.newWorld.on && !d.newWorld.name.trim() && 'לעולם החדש צריך שם',
  (!d.sprint.name.trim() && 'לספרינט צריך שם') || (!d.sprint.ownerId && 'בחרו אחראי לספרינט') || ((!d.sprint.start || !(d.sprint.target > d.sprint.start)) && 'תאריך היעד צריך להיות אחרי תאריך ההתחלה'),
  (!d.tasks.length && 'צריך לפחות משימה אחת') || (d.tasks.some((t) => !t.title.trim()) && 'לכל משימה צריך כותרת') || (d.tasks.some((t) => t.points === '') && 'לכל משימה צריך נקודות'),
  d.tasks.some((t) => !t.assignee) && 'לכל משימה צריך אחראי',
];

export default function IdeaPage() {
  const [draft, setDraft] = useState(loadDraft);
  const [options, setOptions] = useState(null);
  const [capacity, setCapacity] = useState(null);
  const [busy, setBusy] = useState(null); // the status lines of the running request
  const [error, setError] = useState('');
  const [resetting, setResetting] = useState(false);

  const { step, sprint, tasks, project, newWorld } = draft;
  const set = (patch) => setDraft((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) }));
  useEffect(() => storeDraft(draft), [draft]);

  // Every step starts at its top.
  const top = useRef(null);
  useEffect(() => {
    // Braces matter: scrollIntoView may return a promise, which React would take for a cleanup function.
    top.current?.scrollIntoView({ block: 'end' });
  }, [step, draft.created]);

  const loadOptions = () => api('GET', '/api/idea/options').then(setOptions).catch((e) => setError(e.message));
  useEffect(() => {
    loadOptions();
  }, []);

  // The free time of the people, for the sprint's dates.
  useEffect(() => {
    if ((step !== 5 && step !== LAST) || draft.created) return;
    setCapacity(null);
    api('POST', '/api/idea/capacity', { start: sprint.start, target: sprint.target, hoursPerPoint: hoursPerPoint() })
      .then(setCapacity)
      .catch((e) => setError(e.message));
  }, [step, sprint.start, sprint.target, draft.created]);

  async function run(lines, fn) {
    setBusy(lines);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  const go = (to) => {
    setError('');
    set((d) => ({ step: to, reached: Math.max(d.reached, to) }));
  };

  const worldInput = () => ({ worldIds: draft.worldIds, newWorld: newWorld.on ? newWorld : null });

  const suggestProject = () =>
    run(['קורא את הרעיון…', 'מגדיר פרויקט ומטרה…', 'מחפש עולמות תוכן מתאימים…', 'מנסח ספרינט ראשון…'], async () => {
      const p = await api('POST', '/api/idea/project', { idea: draft.idea });
      set((d) => ({
        project: p.project,
        questions: p.questions,
        worldIds: p.worldIds,
        suggestedWorlds: p.worldIds,
        newWorld: p.newWorld ? { on: true, ...p.newWorld } : { on: false, name: '', description: '' },
        sprint: { ...d.sprint, name: p.sprint.name, description: p.sprint.description, start: options.today, target: addDays(options.today, p.sprint.weeks * 7) },
        tasks: [],
        step: 1,
        reached: 1,
      }));
    });

  const manual = () =>
    set((d) => ({ sprint: { ...d.sprint, start: d.sprint.start || options.today, target: d.sprint.target || addDays(options.today, 28) }, step: 1, reached: Math.max(d.reached, 1) }));

  const suggestTasks = () =>
    run(['קורא את הפרויקט ואת עולם התוכן…', 'מפרק את הספרינט למשימות…', 'מעריך נקודות ולוחות זמנים…'], async () => {
      const found = await api('POST', '/api/idea/tasks', { idea: draft.idea, project, sprint, ...worldInput() });
      set((d) => ({ tasks: found.tasks.map((t) => ({ ...t, id: newId(), assignee: '', reason: '' })), reached: d.step }));
    });

  const suggestPeople = () =>
    run(['קורא את היומנים לתקופת הספרינט…', 'משווה תפקידים וכישורים למשימות…', 'מאזן את העומס…'], async () => {
      const found = await api('POST', '/api/idea/assign', { idea: draft.idea, tasks, start: sprint.start, target: sprint.target, hoursPerPoint: hoursPerPoint(), ...worldInput() });
      set({ tasks: tasks.map((t, i) => (found.assignments[i] ? { ...t, ...found.assignments[i] } : t)) });
    });

  const next = () => {
    const to = step + 1;
    // Task dates follow the sprint when it was moved after they were suggested.
    if (step === 3) set((d) => ({ tasks: d.tasks.map((t) => ({ ...t, due: within(t.due, d.sprint.start, d.sprint.target) })) }));
    go(to);
    if (!options?.llm) return;
    if (to === 4 && !tasks.length) suggestTasks();
    if (to === 5 && tasks.every((t) => !t.assignee)) suggestPeople();
  };

  const create = () =>
    run(['יוצר את הפרויקט…', 'פותח ספרינט ומשימות…', 'מקשר את עולם התוכן…'], async () => {
      const made = await api('POST', '/api/idea/create', {
        idea: draft.idea,
        project,
        sprint,
        iteration: draft.iteration,
        tasks: tasks.map(({ title, description, type, points, due, assignee }) => ({ title, description, type, points, due, assignee })),
        ...worldInput(),
      });
      set({ created: made });
      loadOptions();
    });

  const reset = () => {
    setDraft(EMPTY);
    setCapacity(null);
    setError('');
    setResetting(false);
  };

  const field = (group, key) => ({ value: draft[group][key], onChange: (e) => set((d) => ({ [group]: { ...d[group], [key]: e.target.value } })) });
  const changeTask = (id, patch) => set((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const head = (
    <>
      <a ref={top} className="back" href="#/agent">← חזרה לסוכנים</a>
      <h1 className="pagetitle withsoldier"><Soldier as="idea" size={56} mood={busy ? 'thinking' : draft.created ? 'done' : 'idea'} />צור רעיון</h1>
    </>
  );

  if (!options) {
    return (
      <section className="wide">
        {head}
        {error ? <p className="err">⚠️ {error}</p> : <p className="muted">טוען…</p>}
      </section>
    );
  }

  const restart = (draft.created || draft.idea) && (
    resetting ? (
      <span className="orgfilter">
        <span className="small">{draft.created ? 'להתחיל רעיון חדש? מה שנוצר יישאר במערכת.' : 'למחוק את הטיוטה ולהתחיל מחדש?'}</span>
        <button type="button" onClick={reset}>כן</button>
        <button type="button" onClick={() => setResetting(false)}>לא</button>
      </span>
    ) : (
      <span className="orgfilter">
        <button type="button" disabled={Boolean(busy)} onClick={() => setResetting(true)}>↺ רעיון חדש</button>
      </span>
    )
  );

  if (draft.created) {
    return (
      <section className="wide">
        {head}
        {restart}
        <IdeaPlan draft={draft} people={options.people} />
      </section>
    );
  }

  if (!options.editable) {
    return (
      <section className="wide">
        {head}
        <div className="card">
          <p>הסוכן יוצר ספרינטים ומשימות, וכרגע זה אפשרי רק בנתוני דמה. כדי להשתמש בו עברו לנתוני דמה <a href="#/connections">במסך החיבורים</a>.</p>
        </div>
      </section>
    );
  }

  const problem = missing(draft)[step];
  const assigned = tasks.some((t) => t.assignee);

  return (
    <section className="wide idea">
      {head}
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              className={i === step ? 'on' : i < step ? 'done' : ''}
              aria-current={i === step ? 'step' : undefined}
              // Jumping ahead is only possible while everything on the way is filled in.
              disabled={Boolean(busy) || i > draft.reached || (i > step && missing(draft).slice(0, i).some(Boolean))}
              onClick={() => go(i)}
            >
              <span>{i < step ? '✓' : i + 1}</span>{s.title}
            </button>
          </li>
        ))}
      </ol>

      <p className="say">{STEPS[step].say}</p>
      {!options.llm && <p className="err">⚠️ ANTHROPIC_API_KEY חסר בקובץ .env, ולכן אין הצעות. אפשר למלא את השלבים ידנית.</p>}
      {error && <p className="err">⚠️ {error}</p>}
      {busy && <Loader as="idea" steps={busy} />}

      {!busy && step === 0 && (
        <div className="card connform addmeeting worldform">
          <label>
            הרעיון שלי
            <textarea dir="auto" rows={7} maxLength={4000} autoFocus value={draft.idea} onChange={(e) => set({ idea: e.target.value })} placeholder="למשל: מערכת שמתריעה למנהל מחסן לפני שפריט קריטי אוזל, לפי קצב הצריכה וזמני האספקה…" />
          </label>
        </div>
      )}

      {!busy && step === 1 && (
        <>
          <div className="card connform addmeeting worldform">
            <label>שם הפרויקט<input dir="auto" maxLength={80} {...field('project', 'name')} /></label>
            <label>תיאור<textarea dir="auto" rows={5} maxLength={3000} {...field('project', 'description')} /></label>
            <label>מה ה-POC צריך להוכיח<textarea dir="auto" rows={2} maxLength={1000} {...field('project', 'goal')} /></label>
          </div>
          {draft.questions.length > 0 && (
            <div className="card">
              <h2>❓ שאלות פתוחות שכדאי לסגור</h2>
              <ul>{draft.questions.map((q) => <li key={q}>{q}</li>)}</ul>
            </div>
          )}
        </>
      )}

      {!busy && step === 2 && (
        <>
          <div className="card addmeeting">
            <h2>🌍 עולמות תוכן קיימים</h2>
            {options.worlds.length === 0 && <p className="muted">עוד אין עולמות תוכן. אפשר לפתוח חדש כאן למטה.</p>}
            {options.worlds.length > 0 && (
              <fieldset className="invitees">
                <legend>סמנו את העולמות הרלוונטיים</legend>
                {options.worlds.map((w) => (
                  <label key={w.id}>
                    <input
                      type="checkbox"
                      checked={draft.worldIds.includes(w.id)}
                      onChange={(e) => set((d) => ({ worldIds: e.target.checked ? [...d.worldIds, w.id] : d.worldIds.filter((x) => x !== w.id) }))}
                    />
                    {w.name}
                    {draft.suggestedWorlds.includes(w.id) && <small className="muted">✨ מומלץ</small>}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
          <div className="card connform addmeeting worldform">
            <label className="check">
              <input type="checkbox" checked={newWorld.on} onChange={(e) => set((d) => ({ newWorld: { ...d.newWorld, on: e.target.checked } }))} />
              לפתוח עולם תוכן חדש לרעיון
            </label>
            {newWorld.on && (
              <>
                <label>שם העולם<input dir="auto" maxLength={80} {...field('newWorld', 'name')} /></label>
                <label>הידע ההתחלתי<textarea dir="auto" rows={8} maxLength={20000} {...field('newWorld', 'description')} /></label>
                <p className="muted small">בדקו שהתוכן נכון: הסוכנים יסתמכו עליו. אחרי היצירה אפשר להוסיף לעולם קבצים.</p>
              </>
            )}
          </div>
        </>
      )}

      {!busy && step === 3 && (
        <div className="card connform addmeeting worldform">
          <label>שם הספרינט<input dir="auto" maxLength={120} {...field('sprint', 'name')} /></label>
          <label>תיאור<textarea dir="auto" rows={3} maxLength={2000} {...field('sprint', 'description')} /></label>
          <label>
            אחראי
            <select {...field('sprint', 'ownerId')}>
              <option value="">בחרו…</option>
              {options.people.map((p) => <option key={p.id} value={p.id}>{p.fullName} · {p.role}</option>)}
            </select>
          </label>
          <div className="times">
            <label>התחלה<input type="date" {...field('sprint', 'start')} /></label>
            <label>יעד<input type="date" min={sprint.start} {...field('sprint', 'target')} /></label>
          </div>
        </div>
      )}

      {!busy && step === 4 && (
        <>
          <div className="orgfilter">
            {options.llm && <button type="button" onClick={suggestTasks}>✨ {tasks.length ? 'הצע משימות מחדש (מחליף את הרשימה)' : 'הצע משימות'}</button>}
            <label>
              איטרציה{' '}
              <select value={draft.iteration} onChange={(e) => set({ iteration: e.target.value })}>
                {options.iterations.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            {tasks.length > 0 && <span className="muted small">{tasks.length} משימות · {tasks.reduce((s, t) => s + Number(t.points), 0)} נקודות</span>}
          </div>
          {tasks.map((t, i) => (
            <div key={t.id} className="card connform addmeeting worldform ideatask">
              <div className="taskline">
                <b>{i + 1}</b>
                <input dir="auto" aria-label={`כותרת משימה ${i + 1}`} placeholder="כותרת" maxLength={120} value={t.title} onChange={(e) => changeTask(t.id, { title: e.target.value })} />
                <button type="button" className="remove" title="מחק משימה" aria-label={`מחק משימה ${i + 1}`} onClick={() => set((d) => ({ tasks: d.tasks.filter((x) => x.id !== t.id) }))}>✕</button>
              </div>
              <textarea dir="auto" rows={2} aria-label={`תיאור משימה ${i + 1}`} placeholder="תיאור" maxLength={2000} value={t.description} onChange={(e) => changeTask(t.id, { description: e.target.value })} />
              <div className="times">
                <label>
                  סוג
                  <select value={t.type} onChange={(e) => changeTask(t.id, { type: e.target.value })}>
                    <option value="Task">משימה</option>
                    <option value="Story">סיפור משתמש</option>
                    <option value="Bug">באג</option>
                  </select>
                </label>
                <label>נקודות<input type="number" min={0} max={100} step={0.5} value={t.points} onChange={(e) => changeTask(t.id, { points: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
                <label>תאריך יעד<input type="date" min={sprint.start} max={sprint.target} value={t.due} onChange={(e) => changeTask(t.id, { due: e.target.value })} /></label>
              </div>
            </div>
          ))}
          <div className="orgfilter">
            <button type="button" disabled={tasks.length >= 40} onClick={() => set((d) => ({ tasks: [...d.tasks, { id: newId(), title: '', description: '', type: 'Task', points: 3, due: d.sprint.target, assignee: '', reason: '' }] }))}>➕ הוסף משימה</button>
          </div>
        </>
      )}

      {!busy && step === 5 && (
        <>
          {options.llm && (
            <div className="orgfilter">
              <button type="button" onClick={suggestPeople}>✨ {assigned ? 'חלק מחדש (מחליף את הבחירות)' : 'הצע חלוקה'}</button>
            </div>
          )}
          <Loads tasks={tasks} capacity={capacity} />
          <div className="card connform addmeeting worldform">
            {tasks.map((t, i) => (
              <div key={t.id} className="assignrow">
                <span><b>{i + 1}.</b> <bdi>{t.title}</bdi> <small className="muted">· {t.points} נק׳</small></span>
                <select aria-label={`אחראי למשימה ${i + 1}`} value={t.assignee} onChange={(e) => changeTask(t.id, { assignee: e.target.value, reason: '' })}>
                  <option value="">בחרו אחראי…</option>
                  {options.people.map((p) => <option key={p.id} value={p.id}>{p.fullName} · {p.role}</option>)}
                </select>
                {t.reason && <small className="muted">✨ {t.reason}</small>}
              </div>
            ))}
          </div>
        </>
      )}

      {!busy && step === LAST && (
        <>
          <IdeaPlan draft={draft} people={options.people} worlds={options.worlds} />
          <Loads tasks={tasks} capacity={capacity} />
        </>
      )}

      {!busy && (
        <div className="orgfilter ideanav">
          {step > 0 && <button type="button" onClick={() => go(step - 1)}>→ הקודם</button>}
          {step === 0 && options.llm && <button type="button" className="main" disabled={Boolean(problem)} onClick={suggestProject}>✨ בואו נבנה את זה</button>}
          {step === 0 && <button type="button" disabled={Boolean(problem)} onClick={manual}>אמלא ידנית ←</button>}
          {step > 0 && step < LAST && <button type="button" className="main" disabled={Boolean(problem)} onClick={next}>הבא ←</button>}
          {step === LAST && <button type="button" className="main" disabled={missing(draft).some(Boolean)} onClick={create}>✅ אשר וצור את התוכנית</button>}
          {problem && <span className="muted small">{problem}</span>}
        </div>
      )}
      {!busy && restart}
    </section>
  );
}

// How the new work sits on top of what each chosen person already has in the sprint's time.
function Loads({ tasks, capacity }) {
  const ids = [...new Set(tasks.map((t) => t.assignee).filter(Boolean))];
  if (!ids.length) return null;
  if (!capacity) return <p className="muted small">מחשב זמן פנוי…</p>;
  return (
    <div className="card">
      <h2>⚖️ עומס בתקופת הספרינט</h2>
      <div className="scrollx">
        <table>
          <thead>
            <tr><th>שם</th><th>פנוי ביומן</th><th>משימות פתוחות</th><th>בתוכנית הזו</th><th>נשאר</th></tr>
          </thead>
          <tbody>
            {ids.map((id) => {
              const p = capacity.people.find((x) => x.id === id);
              if (!p) return null;
              const planned = tasks.filter((t) => t.assignee === id).reduce((s, t) => s + Number(t.points), 0) * capacity.hoursPerPoint;
              const left = p.freeHours === null ? null : Math.round((p.freeHours - p.loadHours - planned) * 10) / 10;
              return (
                <tr key={id}>
                  <td>{p.fullName}</td>
                  <td>{p.freeHours === null ? 'אין יומן' : `${p.freeHours} ש׳`}</td>
                  <td>{p.loadHours} ש׳</td>
                  <td>{planned} ש׳</td>
                  <td>{left === null ? '—' : <span className={`health ${left < 0 ? 'at_risk' : 'on_track'}`}><bdi dir="ltr">{left}</bdi> ש׳</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <small className="muted">לפי {capacity.hoursPerPoint} שעות לנקודה. "משימות פתוחות" לא כולל את ה-Backlog.</small>
    </div>
  );
}

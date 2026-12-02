import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import SuggestAssignee from './SuggestAssignee.jsx';
import { STATUS_HE } from '../../charts/charts.jsx';

// Creating and changing projects and tasks in the mock data. All of it stays hidden on real data.
function CreateForm({ label, heading, url, initial, fields, onCreated }) {
  const [options, setOptions] = useState(null);
  const [values, setValues] = useState(null); // null while the form is closed
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    api('GET', '/api/mock/options').then(setOptions).catch(() => {});
  }, []);

  if (!options?.editable) return null;

  if (!values) {
    return (
      <div className="orgfilter calpick">
        <button type="button" onClick={() => { setValues(initial(options)); setError(''); setNote(''); }}>{label}</button>
        {note && <span className="muted small">{note}</span>}
      </div>
    );
  }

  const bind = (key) => ({ value: values[key], onChange: (e) => setValues({ ...values, [key]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const made = await api('POST', url, values);
      setValues(null);
      setNote(onCreated(made) ?? '');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card connform addmeeting" onSubmit={submit}>
      <h2>{heading}</h2>
      {fields(bind, options, values, (key, value) => setValues((v) => v && { ...v, [key]: value }))}
      <div className="orgfilter">
        <button type="submit" disabled={busy}>{busy ? 'יוצר…' : 'צור'}</button>
        <button type="button" disabled={busy} onClick={() => setValues(null)}>ביטול</button>
      </div>
      {error && <p className="err">⚠️ {error}</p>}
    </form>
  );
}

const text = (label, props) => (
  <label>
    {label}
    <input dir="auto" {...props} />
  </label>
);
const area = (props) => (
  <label>
    תיאור
    <textarea dir="auto" maxLength={2000} {...props} />
  </label>
);
const select = (label, props, options) => (
  <label>
    {label}
    <select {...props}>
      {options.map(([value, name]) => (
        <option key={value} value={value}>{name}</option>
      ))}
    </select>
  </label>
);
const owners = (people) => [['', 'בחרו…'], ...people.map((p) => [p.id, p.fullName])];

export function NewProject() {
  return (
    <CreateForm
      label="➕ ספרינט חדש"
      heading="➕ ספרינט חדש"
      url="/api/mock/projects"
      initial={(o) => ({ name: '', description: '', ownerId: '', start: o.today, target: '', phase: 'תכנון' })}
      onCreated={(made) => {
        window.location.hash = `#/project/${made.id}`;
      }}
      fields={(bind, options, values) => (
        <>
          {text('שם הספרינט', { required: true, maxLength: 120, autoFocus: true, ...bind('name') })}
          {area(bind('description'))}
          {select('אחראי', { required: true, ...bind('ownerId') }, owners(options.people))}
          <div className="times">
            {text('התחלה', { type: 'date', required: true, ...bind('start') })}
            {text('יעד', { type: 'date', required: true, min: values.start, ...bind('target') })}
          </div>
          {text('שלב', { maxLength: 40, ...bind('phase') })}
        </>
      )}
    />
  );
}

const TYPE_OPTIONS = [['Task', 'משימה'], ['Story', 'סיפור משתמש'], ['Bug', 'באג']];

// `extra` is placed right under the assignee.
function TaskFields({ bind, options, extra }) {
  return (
    <>
      {text('כותרת', { required: true, maxLength: 120, autoFocus: true, ...bind('title') })}
      {area(bind('description'))}
      {select('סוג', bind('type'), TYPE_OPTIONS)}
      {select('אחראי', { required: true, ...bind('assignee') }, owners(options.people))}
      {extra}
      {select('איטרציה', bind('sprint'), options.sprints.map((s) => [s, s]))}
      <div className="times">
        {text('נקודות', { type: 'number', min: 0, max: 100, step: 0.5, required: true, ...bind('points') })}
        {text('תאריך יעד (לא חובה)', { type: 'date', ...bind('due') })}
      </div>
    </>
  );
}

export function ManageMockTask({ taskKey, onSaved, onDeleted }) {
  const [form, setForm] = useState(null); // options and the task as saved
  const [values, setValues] = useState(null); // null while the form is closed
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const url = `/api/mock/tasks/${taskKey}`;

  const close = () => {
    setValues(null);
    setConfirming(false);
    setError('');
  };

  async function run(fn) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const load = () =>
    run(async () => {
      const f = await api('GET', url);
      setForm(f);
      if (!f.editable) return;
      const t = f.task;
      setValues({
        title: t.title,
        description: t.description ?? '',
        type: t.type,
        assignee: t.assignee,
        sprint: t.sprint,
        points: String(t.points),
        due: t.due ?? '',
        status: t.status,
        note: t.note ?? '',
      });
    });

  // Whether editing is possible at all is asked once, up front.
  useEffect(() => {
    close();
    api('GET', '/api/mock/options').then(setForm).catch(() => {});
  }, [taskKey]);

  if (!form?.editable) return null;

  if (!values) {
    return (
      <div className="orgfilter calpick">
        <button type="button" disabled={busy} onClick={load}>✏️ עריכת המשימה</button>
        {error && <span className="err">⚠️ {error}</span>}
      </div>
    );
  }

  const bind = (key) => ({ value: values[key], onChange: (e) => setValues({ ...values, [key]: e.target.value }) });

  return (
    <form
      className="card connform addmeeting"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api('PUT', url, values);
          close();
          onSaved();
        });
      }}
    >
      <h2>✏️ עריכת המשימה</h2>
      {select('סטטוס', bind('status'), form.statuses.map((s) => [s, STATUS_HE[s]]))}
      {text(values.status === 'Blocked' ? 'סיבת החסימה' : 'הערה (לא חובה)', { maxLength: 300, ...bind('note') })}
      <TaskFields bind={bind} options={form} />
      <div className="orgfilter">
        <button type="submit" disabled={busy}>{busy ? 'שומר…' : 'שמור'}</button>
        <button type="button" disabled={busy} onClick={close}>ביטול</button>
        {!confirming && <button type="button" disabled={busy} onClick={() => setConfirming(true)}>🗑️ מחק</button>}
      </div>
      {confirming && (
        <div className="orgfilter">
          <span className="small">למחוק את המשימה {taskKey}? אי אפשר לשחזר אותה מהמסך.</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(async () => {
              await api('DELETE', url);
              onDeleted();
            })}
          >
            כן, מחק
          </button>
          <button type="button" onClick={() => setConfirming(false)}>לא</button>
        </div>
      )}
      {error && <p className="err">⚠️ {error}</p>}
    </form>
  );
}

export function NewMockTask({ project, onDone }) {
  return (
    <CreateForm
      label="➕ משימה חדשה"
      heading="➕ משימה חדשה"
      url="/api/mock/tasks"
      initial={(o) => ({ project, title: '', description: '', type: 'Task', assignee: '', points: '3', sprint: o.sprints[0], due: '' })}
      onCreated={(made) => {
        onDone();
        return `נוצרה המשימה ${made.key}`;
      }}
      fields={(bind, options, values, set) => (
        <TaskFields
          bind={bind}
          options={options}
          extra={
            <SuggestAssignee
              key={[values.title, values.description, values.type, values.points, values.sprint, values.due].join('|')}
              task={values}
              onPick={(id) => set('assignee', id)}
            />
          }
        />
      )}
    />
  );
}

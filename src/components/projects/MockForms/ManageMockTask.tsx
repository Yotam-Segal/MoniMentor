import { useState, type FormEvent } from 'react';
import { useAction, useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import { STATUS_HE } from '@/charts/status.ts';
import type { Ticket } from '@shared/types.ts';
import TextField from '@/components/ui/TextField.tsx';
import SelectField from '@/components/ui/SelectField.tsx';
import TaskFields from './TaskFields.tsx';
import type { Bind, MockOptions, TaskValues } from './MockForms.store.ts';

type MockTaskForm = MockOptions & { task: Ticket };
type EditValues = TaskValues & { status: string; note: string };

type ManageMockTaskProps = { taskKey: string; onSaved: () => void; onDeleted: () => void };

const valuesOf = (t: Ticket): EditValues => ({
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

// "✏️ עריכת המשימה" in the mock data: every field, the status, and deleting it.
export default function ManageMockTask({ taskKey, onSaved, onDeleted }: ManageMockTaskProps) {
  // Whether editing is possible at all is asked once, up front; opening the form loads the task itself.
  // A new task means a new component: the task page gives it `key={taskKey}`, so nothing carries over.
  const options = useApi<MockOptions>('/api/mock/options').data;
  const [loaded, setForm] = useState<MockTaskForm | null>(null); // options and the task as saved
  const form: MockOptions = loaded ?? options;
  const [values, setValues] = useState<EditValues | null>(null); // null while the form is closed
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run, setError } = useAction();
  const url = `/api/mock/tasks/${taskKey}`;

  const close = () => {
    setValues(null);
    setConfirming(false);
    setError('');
  };

  const handleOpen = () =>
    run(async () => {
      const f = await api<MockTaskForm>('GET', url);
      setForm(f);
      if (f.editable) setValues(valuesOf(f.task));
    });

  if (!form?.editable) return null;

  if (!values) {
    return (
      <div className="orgfilter calpick">
        <button type="button" disabled={busy} onClick={handleOpen}>
          ✏️ עריכת המשימה
        </button>
        {error && <span className="err">⚠️ {error}</span>}
      </div>
    );
  }

  const bind: Bind = (key) => ({
    value: values[key],
    onChange: (e) => setValues({ ...values, [key]: e.target.value }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('PUT', url, values);
      close();
      onSaved();
    });
  };
  const handleDelete = () =>
    run(async () => {
      await api('DELETE', url);
      onDeleted();
    });

  return (
    <form className="card connform addmeeting" onSubmit={handleSubmit}>
      <h2>✏️ עריכת המשימה</h2>
      <SelectField
        label="סטטוס"
        options={form.statuses.map((s) => [s, STATUS_HE[s]])}
        {...bind('status')}
      />
      <TextField
        label={values.status === 'Blocked' ? 'סיבת החסימה' : 'הערה (לא חובה)'}
        maxLength={300}
        {...bind('note')}
      />
      <TaskFields bind={bind} options={form} />
      <div className="orgfilter">
        <button type="submit" disabled={busy}>
          {busy ? 'שומר…' : 'שמור'}
        </button>
        <button type="button" disabled={busy} onClick={close}>
          ביטול
        </button>
        {!confirming && (
          <button type="button" disabled={busy} onClick={() => setConfirming(true)}>
            🗑️ מחק
          </button>
        )}
      </div>
      {confirming && (
        <div className="orgfilter">
          <span className="small">למחוק את המשימה {taskKey}? אי אפשר לשחזר אותה מהמסך.</span>
          <button type="button" disabled={busy} onClick={handleDelete}>
            כן, מחק
          </button>
          <button type="button" onClick={() => setConfirming(false)}>
            לא
          </button>
        </div>
      )}
      {error && <p className="err">⚠️ {error}</p>}
    </form>
  );
}

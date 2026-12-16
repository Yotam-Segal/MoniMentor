import { useState, type FormEvent } from 'react';
import { useAction } from '@/lib/hooks.ts';
import type { ChangeResult } from '@shared/types.ts';
import { api } from '@/lib/api.ts';
import JiraFields from './JiraFields.tsx';
import { useWritable } from './useWritable.ts';
import { EMPTY, type JiraOptions } from './JiraTaskForms.store.ts';

type NewTaskProps = { project: string; onDone: () => void };

// "➕ משימה חדשה" in a Jira project. Opening the form reads the project's task types and people.
export default function NewTask({ project, onDone }: NewTaskProps) {
  const writable = useWritable();
  const { busy, error, run } = useAction();
  const [options, setOptions] = useState<JiraOptions | null>(null); // null while the form is closed
  const [values, setValues] = useState(EMPTY);
  const [note, setNote] = useState('');

  if (!writable) return null;

  const handleOpen = () =>
    run(async () => {
      const o = await api<JiraOptions>('GET', `/api/jira/projects/${project}/options`);
      // A plain task is the default type, when the project has one.
      setValues({
        ...EMPTY,
        type: o.types.find((t) => /task|משימה/i.test(t.name))?.id ?? o.types[0]?.id ?? '',
      });
      setOptions(o);
      setNote('');
    });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const made = await api<ChangeResult>('POST', '/api/jira/issues', { ...values, project });
      setOptions(null);
      setNote(made.warning ?? `נוצרה המשימה ${made.key}`);
      onDone();
    });
  };

  return (
    <div className="addmeeting">
      {!options ? (
        <div className="orgfilter calpick">
          <button type="button" disabled={busy} onClick={handleOpen}>
            {busy ? 'טוען…' : '➕ משימה חדשה'}
          </button>
          {note && <span className="muted small">{note}</span>}
        </div>
      ) : (
        <form className="connform" onSubmit={handleSubmit}>
          <label>
            סוג
            <select
              value={values.type}
              onChange={(e) => setValues({ ...values, type: e.target.value })}
            >
              {options.types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <JiraFields
            values={values}
            set={setValues}
            people={options.people}
            hasPoints={options.hasPoints}
          />
          <div className="orgfilter">
            <button type="submit" disabled={busy}>
              {busy ? 'יוצר…' : 'צור ב-Jira'}
            </button>
            <button type="button" disabled={busy} onClick={() => setOptions(null)}>
              ביטול
            </button>
          </div>
        </form>
      )}
      {error && <p className="err">⚠️ {error}</p>}
    </div>
  );
}

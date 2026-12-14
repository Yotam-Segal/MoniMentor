import { useState, type FormEvent, type ReactNode } from 'react';
import { useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import type { Bind, MockOptions } from './MockForms.store.ts';

type Values = Record<string, string>;

/** What the server answers after creating: a sprint has an id, a task a key. */
type CreatedItem = { id?: string; key?: string };

type CreateFormProps = {
  /** The button that opens the form. */
  label: string;
  heading: string;
  /** Where the new thing is posted. */
  url: string;
  initial: (options: MockOptions) => Values;
  /** The form's fields. `set` changes one value from outside an input. */
  fields: (
    bind: Bind,
    options: MockOptions,
    values: Values,
    set: (key: string, value: string) => void
  ) => ReactNode;
  /** Gets what was made (a sprint's id, a task's key); a returned text is shown next to the button. */
  onCreated: (made: CreatedItem) => string | void;
};

// A button that opens a form for something new in the mock data. Hidden on real data.
export default function CreateForm({
  label,
  heading,
  url,
  initial,
  fields,
  onCreated,
}: CreateFormProps) {
  const options = useApi<MockOptions>('/api/mock/options').data;
  const [values, setValues] = useState<Values | null>(null); // null while the form is closed
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  if (!options?.editable) return null;

  const handleOpen = () => {
    setValues(initial(options));
    setError('');
    setNote('');
  };

  if (!values) {
    return (
      <div className="orgfilter calpick">
        <button type="button" onClick={handleOpen}>
          {label}
        </button>
        {note && <span className="muted small">{note}</span>}
      </div>
    );
  }

  const bind: Bind = (key) => ({
    value: values[key],
    onChange: (e) => setValues({ ...values, [key]: e.target.value }),
  });
  const set = (key: string, value: string) => setValues((v) => v && { ...v, [key]: value });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const made = await api<CreatedItem>('POST', url, values);
      setValues(null);
      setNote((onCreated(made) as string | undefined) ?? '');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card connform addmeeting" onSubmit={handleSubmit}>
      <h2>{heading}</h2>
      {fields(bind, options, values, set)}
      <div className="orgfilter">
        <button type="submit" disabled={busy}>
          {busy ? 'יוצר…' : 'צור'}
        </button>
        <button type="button" disabled={busy} onClick={() => setValues(null)}>
          ביטול
        </button>
      </div>
      {error && <p className="err">⚠️ {error}</p>}
    </form>
  );
}

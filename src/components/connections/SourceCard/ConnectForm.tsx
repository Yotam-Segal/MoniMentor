import { useState, type FormEvent } from 'react';
import type { SourceForm } from './SourceCard.store.tsx';

type ConnectFormProps = {
  form: SourceForm;
  busy: boolean;
  /** Resolves true once connected; the typed details are then cleared. */
  onConnect: (values: Record<string, string>) => Promise<boolean>;
};

// The pre-filled values: a field's default link, or a select's first option.
const initialValues = (form: SourceForm): Record<string, string> =>
  Object.fromEntries(
    form.fields
      .filter((f) => f.default || f.options)
      .map((f) => [f.key, f.default ?? f.options![0].value])
  );

// The details a source needs to connect. Secrets are typed as passwords and never filled in by the browser.
export default function ConnectForm({ form, busy, onConnect }: ConnectFormProps) {
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(form));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (await onConnect(values)) setValues(initialValues(form));
  };

  return (
    <form className="connform" onSubmit={handleSubmit}>
      <div className="muted small">{form.help}</div>
      {form.fields.map((f) => (
        <label key={f.key}>
          {f.label}
          {f.options ? (
            <select
              dir="rtl"
              value={values[f.key] ?? f.options[0].value}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            >
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={f.secret ? 'password' : 'text'}
              dir="ltr"
              autoComplete={f.secret ? 'new-password' : 'off'}
              placeholder={f.placeholder}
              required={f.required}
              value={values[f.key] ?? ''}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            />
          )}
        </label>
      ))}
      <div className="orgfilter">
        <button type="submit" disabled={busy}>
          {busy ? 'מתחבר ומושך נתונים…' : 'התחבר'}
        </button>
      </div>
    </form>
  );
}

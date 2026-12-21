import Icon from './Icon.tsx';
import { useState, type FormEvent } from 'react';

export type NameDescription = { name: string; description: string };

type NameDescriptionFormProps = {
  title: string;
  /** What is saved now. The form starts from it. */
  saved: NameDescription;
  rows: number;
  maxLength: number;
  placeholder?: string;
  /** Disables saving while another action runs. */
  busy: boolean;
  /** Saves the typed values and resolves to what was saved, or undefined when saving failed. */
  onSave: (values: NameDescription) => Promise<NameDescription | undefined>;
};

// Name and description of a project or a content world, saved together with "שמור".
export default function NameDescriptionForm(props: NameDescriptionFormProps) {
  const { title, saved, rows, maxLength, placeholder, busy, onSave } = props;
  const [form, setForm] = useState<NameDescription>(pick(saved));
  const [justSaved, setJustSaved] = useState(false);
  const dirty = form.name !== saved.name || form.description !== saved.description;

  const change = (field: keyof NameDescription, value: string) => {
    setForm({ ...form, [field]: value });
    setJustSaved(false);
  };
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setJustSaved(false);
    const next = await onSave(form);
    if (!next) return;
    setForm(pick(next));
    setJustSaved(true);
  };

  return (
    <form className="card connform addmeeting worldform" onSubmit={handleSubmit}>
      <h2>{title}</h2>
      <label>
        שם
        <input
          dir="auto"
          maxLength={80}
          value={form.name}
          onChange={(e) => change('name', e.target.value)}
        />
      </label>
      <label>
        תיאור
        <textarea
          dir="auto"
          rows={rows}
          maxLength={maxLength}
          value={form.description}
          onChange={(e) => change('description', e.target.value)}
          placeholder={placeholder}
        />
      </label>
      <div className="orgfilter">
        <button type="submit" disabled={busy || !dirty || !form.name.trim()}>
          שמור
        </button>
        {dirty && (
          <button type="button" onClick={() => setForm(pick(saved))}>
            בטל שינויים
          </button>
        )}
        {justSaved && !dirty && (
          <span className="saved confirmed" role="status">
            <Icon name="check" /> נשמר
          </span>
        )}
      </div>
    </form>
  );
}

const pick = (x: NameDescription): NameDescription => ({
  name: x.name,
  description: x.description,
});

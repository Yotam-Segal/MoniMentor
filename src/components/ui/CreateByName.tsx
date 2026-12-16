import { useState, type FormEvent } from 'react';
import { useAction } from '@/lib/hooks.ts';

type CreateByNameProps = {
  /** The button that opens the form, e.g. "➕ פרויקט חדש". */
  buttonLabel: string;
  fieldLabel: string;
  placeholder?: string;
  /** Creates the item and moves on to it. Throws to show an error. */
  onCreate: (name: string) => Promise<void>;
};

// "New …": a button that opens a one-field form, the name of what is created.
export default function CreateByName({
  buttonLabel,
  fieldLabel,
  placeholder,
  onCreate,
}: CreateByNameProps) {
  const [name, setName] = useState<string | null>(null); // not null while a new item is being named
  const { busy, error, run } = useAction();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(() => onCreate(name));
  };

  return (
    <>
      <div className="orgfilter">
        <button
          type="button"
          className={name === null ? '' : 'on'}
          onClick={() => setName(name === null ? '' : null)}
        >
          {buttonLabel}
        </button>
      </div>
      {name !== null && (
        <form className="card connform addmeeting" onSubmit={handleSubmit}>
          <label>
            {fieldLabel}
            <input
              dir="auto"
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={placeholder}
            />
          </label>
          <div className="orgfilter">
            <button type="submit" disabled={busy || !name.trim()}>
              צור
            </button>
            <button type="button" onClick={() => setName(null)}>
              ביטול
            </button>
          </div>
        </form>
      )}
      {error && <p className="err">⚠️ {error}</p>}
    </>
  );
}

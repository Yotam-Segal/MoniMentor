import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { ScheduleInput, TeamOption } from '@shared/types.ts';
import { DAY_LABELS, KIND_LABEL, TEAM_KINDS } from './SchedulesPage.store.ts';

type ScheduleFormProps = {
  initial: ScheduleInput;
  teams: TeamOption[];
  busy: boolean;
  onSave: (values: ScheduleInput) => void;
  onCancel: () => void;
};

// What to write, for which team or request, on which days and at what time.
export default function ScheduleForm({
  initial,
  teams,
  busy,
  onSave,
  onCancel,
}: ScheduleFormProps) {
  const [v, setV] = useState(initial);
  const bind = (key: keyof ScheduleInput) => ({
    value: v[key] as string,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setV({ ...v, [key]: e.target.value }),
  });
  const toggleDay = (d: number) =>
    setV({
      ...v,
      days: v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d].sort(),
    });
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(v);
  };

  return (
    <form className="card connform" onSubmit={handleSubmit}>
      <label>
        מה להכין
        <select {...bind('kind')}>
          {Object.entries(KIND_LABEL).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {TEAM_KINDS.includes(v.kind) && (
        <label>
          צוות
          <select {...bind('teamId')}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {v.kind === 'custom' && (
        <label>
          הבקשה
          <textarea
            required
            maxLength={2000}
            dir="auto"
            placeholder="למשל: סכם את הטיקטים שבעבודה ומה חסום"
            {...bind('prompt')}
          />
        </label>
      )}
      <label>
        שם (לא חובה)
        <input maxLength={80} dir="auto" {...bind('name')} />
      </label>
      <div className="orgfilter" role="group" aria-label="ימים">
        {DAY_LABELS.map((label, d) => (
          <button
            key={label}
            type="button"
            className={v.days.includes(d) ? 'on' : ''}
            aria-pressed={v.days.includes(d)}
            onClick={() => toggleDay(d)}
          >
            {label}
          </button>
        ))}
      </div>
      <label>
        שעה
        <input type="time" required {...bind('time')} />
      </label>
      <div className="orgfilter">
        <button type="submit" disabled={busy || !v.days.length}>
          שמור תזמון
        </button>
        <button type="button" onClick={onCancel}>
          ביטול
        </button>
      </div>
    </form>
  );
}

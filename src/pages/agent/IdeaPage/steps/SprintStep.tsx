import type { IdeaWizard } from '../useIdeaWizard.ts';
import PersonOptions from './PersonOptions.tsx';

// Step 4: the first sprint: name, owner and dates.
export default function SprintStep({ wizard: { draft, field, options } }: { wizard: IdeaWizard }) {
  return (
    <div className="card connform addmeeting worldform">
      <label>
        שם הספרינט
        <input dir="auto" maxLength={120} {...field('sprint', 'name')} />
      </label>
      <label>
        תיאור
        <textarea dir="auto" rows={3} maxLength={2000} {...field('sprint', 'description')} />
      </label>
      <label>
        אחראי
        <select {...field('sprint', 'ownerId')}>
          <option value="">בחרו…</option>
          <PersonOptions people={options.people} />
        </select>
      </label>
      <div className="times">
        <label>
          התחלה
          <input type="date" {...field('sprint', 'start')} />
        </label>
        <label>
          יעד
          <input type="date" min={draft.sprint.start} {...field('sprint', 'target')} />
        </label>
      </div>
    </div>
  );
}

import type { IdeaWizard } from '../useIdeaWizard.ts';
import Loads from './Loads.tsx';
import PersonOptions from './PersonOptions.tsx';

// Step 6: who does each task, suggested by the model from roles, skills and free time.
export default function PeopleStep({ wizard }: { wizard: IdeaWizard }) {
  const { draft, options, capacity, changeTask } = wizard;
  const { tasks } = draft;
  const assigned = tasks.some((t) => t.assignee);

  return (
    <>
      {options.llm && (
        <div className="orgfilter">
          <button type="button" onClick={wizard.suggestPeople}>
            ✨ {assigned ? 'חלק מחדש (מחליף את הבחירות)' : 'הצע חלוקה'}
          </button>
        </div>
      )}
      <Loads tasks={tasks} capacity={capacity} />
      <div className="card connform addmeeting worldform">
        {tasks.map((t, i) => (
          <div key={t.id} className="assignrow">
            <span>
              <b>{i + 1}.</b> <bdi>{t.title}</bdi> <small className="muted">· {t.points} נק׳</small>
            </span>
            <select
              aria-label={`אחראי למשימה ${i + 1}`}
              value={t.assignee}
              onChange={(e) => changeTask(t.id, { assignee: e.target.value, reason: '' })}
            >
              <option value="">בחרו אחראי…</option>
              <PersonOptions people={options.people} />
            </select>
            {t.reason && <small className="muted">✨ {t.reason}</small>}
          </div>
        ))}
      </div>
    </>
  );
}

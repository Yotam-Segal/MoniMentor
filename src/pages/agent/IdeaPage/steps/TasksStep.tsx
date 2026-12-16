import { MAX_TASKS } from '../IdeaPage.store.ts';
import { newTask } from '../IdeaPage.utils.ts';
import type { IdeaWizard } from '../useIdeaWizard.ts';
import TaskEditor from './TaskEditor.tsx';

// Step 5: the sprint's tasks, suggested by the model and edited by hand, and the iteration they go to.
export default function TasksStep({ wizard }: { wizard: IdeaWizard }) {
  const { draft, set, options } = wizard;
  const { tasks } = draft;
  const points = tasks.reduce((s, t) => s + Number(t.points), 0);

  const handleAdd = () => set((d) => ({ tasks: [...d.tasks, newTask(d.sprint.target)] }));
  const handleRemove = (id: string) => set((d) => ({ tasks: d.tasks.filter((x) => x.id !== id) }));

  return (
    <>
      <div className="orgfilter">
        {options.llm && (
          <button type="button" onClick={wizard.suggestTasks}>
            ✨ {tasks.length ? 'הצע משימות מחדש (מחליף את הרשימה)' : 'הצע משימות'}
          </button>
        )}
        <label>
          איטרציה{' '}
          <select value={draft.iteration} onChange={(e) => set({ iteration: e.target.value })}>
            {options.iterations.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        {tasks.length > 0 && (
          <span className="muted small">
            {tasks.length} משימות · {points} נקודות
          </span>
        )}
      </div>
      {tasks.map((t, i) => (
        <TaskEditor
          key={t.id}
          task={t}
          number={i + 1}
          sprint={draft.sprint}
          onChange={(patch) => wizard.changeTask(t.id, patch)}
          onRemove={() => handleRemove(t.id)}
        />
      ))}
      <div className="orgfilter">
        <button type="button" disabled={tasks.length >= MAX_TASKS} onClick={handleAdd}>
          ➕ הוסף משימה
        </button>
      </div>
    </>
  );
}

import Icon from '@/components/ui/Icon.tsx';
import type { TaskType } from '@shared/types.ts';
import { TASK_TYPES, type DraftTask, type IdeaDraft } from '../IdeaPage.store.ts';

type TaskEditorProps = {
  task: DraftTask;
  /** Its place in the list, from 1. */
  number: number;
  sprint: IdeaDraft['sprint'];
  onChange: (patch: Partial<DraftTask>) => void;
  onRemove: () => void;
};

// One task of the plan: title, description, type, points and a deadline within the sprint.
export default function TaskEditor({
  task: t,
  number: n,
  sprint,
  onChange,
  onRemove,
}: TaskEditorProps) {
  return (
    <div className="card connform addmeeting worldform ideatask">
      <div className="taskline">
        <b>{n}</b>
        <input
          dir="auto"
          aria-label={`כותרת משימה ${n}`}
          placeholder="כותרת"
          maxLength={120}
          value={t.title}
          onChange={(e) => onChange({ title: e.target.value })}
        />
        <button
          type="button"
          className="remove"
          title="מחק משימה"
          aria-label={`מחק משימה ${n}`}
          onClick={onRemove}
        >
          <Icon name="close" />
        </button>
      </div>
      <textarea
        dir="auto"
        rows={2}
        aria-label={`תיאור משימה ${n}`}
        placeholder="תיאור"
        maxLength={2000}
        value={t.description}
        onChange={(e) => onChange({ description: e.target.value })}
      />
      <div className="times">
        <label>
          סוג
          <select value={t.type} onChange={(e) => onChange({ type: e.target.value as TaskType })}>
            {TASK_TYPES.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          נקודות
          <input
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={t.points}
            onChange={(e) =>
              onChange({ points: e.target.value === '' ? '' : Number(e.target.value) })
            }
          />
        </label>
        <label>
          תאריך יעד
          <input
            type="date"
            min={sprint.start}
            max={sprint.target}
            value={t.due}
            onChange={(e) => onChange({ due: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}

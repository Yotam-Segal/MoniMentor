import type { JiraPerson, JiraValues } from './JiraTaskForms.store.ts';

type JiraFieldsProps<V extends JiraValues> = {
  values: V;
  set: (values: NoInfer<V>) => void;
  people: JiraPerson[];
  /** The project has a story-points field. */
  hasPoints: boolean;
};

// A Jira task's fields, shared by the new-task and the manage-task forms.
export default function JiraFields<V extends JiraValues>({
  values,
  set,
  people,
  hasPoints,
}: JiraFieldsProps<V>) {
  const bind = (key: keyof JiraValues) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => set({ ...values, [key]: e.target.value }),
  });
  return (
    <>
      <label>
        כותרת
        <input required maxLength={255} dir="auto" {...bind('summary')} />
      </label>
      <label>
        תיאור
        <textarea dir="auto" {...bind('description')} />
      </label>
      <label>
        אחראי
        <select {...bind('assignee')}>
          <option value="">לא משויך</option>
          {people.map((p) => (
            <option key={p.accountId} value={p.accountId}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        תאריך יעד
        <input type="date" {...bind('due')} />
      </label>
      {hasPoints && (
        <label>
          נקודות
          <input type="number" min="0" step="0.5" {...bind('points')} />
        </label>
      )}
    </>
  );
}

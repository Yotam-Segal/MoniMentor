import SuggestAssignee from '../SuggestAssignee.tsx';
import CreateForm from './CreateForm.tsx';
import TaskFields from './TaskFields.tsx';

type NewMockTaskProps = { project: string; onDone: () => void };

// "➕ משימה חדשה" in a sprint of the mock data, with a suggestion of who fits it.
export default function NewMockTask({ project, onDone }: NewMockTaskProps) {
  return (
    <CreateForm
      label="➕ משימה חדשה"
      heading="➕ משימה חדשה"
      url="/api/mock/tasks"
      initial={(o) => ({
        project,
        title: '',
        description: '',
        type: 'Task',
        assignee: '',
        points: '3',
        sprint: o.sprints[0],
        due: '',
      })}
      onCreated={(made) => {
        onDone();
        return `נוצרה המשימה ${made.key}`;
      }}
      fields={(bind, options, values, set) => (
        <TaskFields
          bind={bind}
          options={options}
          extra={
            // A new suggestion whenever what it depends on changes.
            <SuggestAssignee
              key={[
                values.title,
                values.description,
                values.type,
                values.points,
                values.sprint,
                values.due,
              ].join('|')}
              task={values}
              onPick={(id) => set('assignee', id)}
            />
          }
        />
      )}
    />
  );
}

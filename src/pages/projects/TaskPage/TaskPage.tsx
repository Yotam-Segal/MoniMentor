import { useApi } from '@/lib/hooks.ts';
import BackLink from '@/components/ui/BackLink.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import ManageTask from '@/components/projects/JiraTaskForms/ManageTask.tsx';
import ManageMockTask from '@/components/projects/MockForms/ManageMockTask.tsx';
import type { TaskDetail } from '@shared/types.ts';
import TaskHeader from './TaskHeader.tsx';
import TaskAlerts from './TaskAlerts.tsx';
import TaskDescription from './TaskDescription.tsx';
import TaskDetails from './TaskDetails.tsx';
import TaskTimeline from './TaskTimeline.tsx';
import TaskCode from './TaskCode.tsx';
import TaskMeetings from './TaskMeetings.tsx';
import RelatedTasks from './RelatedTasks.tsx';

// One task: what it is, who has it, its history, its code and the meetings about it.
export default function TaskPage({ id }: { id: string }) {
  const { data: task, error, reload } = useApi<TaskDetail>(`/api/task/${id}`);

  if (!task) return <PageStatus error={error} />;

  // After a delete there is no task to show: go to its sprint.
  const handleDeleted = () => {
    window.location.hash = task.project ? `#/project/${task.project.id}` : '#/projects';
  };

  return (
    <section className="wide person">
      <BackLink href="#/" history />
      <TaskHeader task={task} />

      <ManageTask taskKey={task.key} onDone={reload} />
      <ManageMockTask
        key={task.key}
        taskKey={task.key}
        onSaved={reload}
        onDeleted={handleDeleted}
      />

      <TaskAlerts task={task} />

      <div className="grid2">
        <TaskDescription task={task} />
        <TaskDetails task={task} />
      </div>

      <div className="grid2">
        <TaskTimeline history={task.history} />
        <TaskCode commits={task.commits} changes={task.changes} />
      </div>

      <TaskMeetings meetings={task.meetings} />
      <RelatedTasks tasks={task.related} />
    </section>
  );
}

import { useState } from 'react';
import type { DailyStats, PrioritizedTask } from '@shared/types.ts';
import { STATUS_HE } from '../status.ts';
import type { TaskFilter } from './DailyViz.utils.ts';
import DailyKpis from './DailyKpis.tsx';
import StatusCard from './StatusCard.tsx';
import LoadCard from './LoadCard.tsx';
import PaceCard from './PaceCard.tsx';
import PriorityList from './PriorityList.tsx';

/** Turns a filter on, or off when it is the one already on. */
export type ToggleFilter = (id: string, label: string, test: TaskFilter['test']) => void;
/** The class of a chart element: "active" while its filter is on. */
export type ActiveClass = (id: string) => string;

// The daily's charts. Clickable chart elements all feed one filter that narrows the task list below.
export default function DailyViz({ stats }: { stats: DailyStats }) {
  const [filter, setFilter] = useState<TaskFilter | null>(null);
  const tasks = stats.prioritized;
  const shown = filter ? tasks.filter(filter.test) : tasks;

  const toggle: ToggleFilter = (id, label, test) =>
    setFilter((f) => (f?.id === id ? null : { id, label, test }));
  const active: ActiveClass = (id) => (filter?.id === id ? 'active' : '');
  const toggleStatus = (s: PrioritizedTask['status']) =>
    toggle(`s:${s}`, STATUS_HE[s], (t) => t.status === s);

  return (
    <div className="viz">
      <DailyKpis stats={stats} active={active} onToggle={toggle} onClear={() => setFilter(null)} />

      <div className="grid2">
        <StatusCard tasks={tasks} activeId={filter?.id} active={active} onPick={toggleStatus} />
        <LoadCard tasks={tasks} active={active} onToggle={toggle} />
      </div>

      <PaceCard projects={stats.projects} active={active} onToggle={toggle} />

      <PriorityList tasks={tasks} shown={shown} filter={filter} onClear={() => setFilter(null)} />
    </div>
  );
}

import type { PrioritizedTask, TaskStatus } from '@shared/types.ts';
import { OPEN_ORDER } from './DailyViz.store.ts';

/** What narrows the task list: an id (to mark what was clicked), its label, and which tasks it keeps. */
export type TaskFilter = { id: string; label: string; test: (t: PrioritizedTask) => boolean };

/** A number at the top that filters the list when clicked; `test` null shows everything. */
export type Kpi = {
  id: string;
  value: number;
  label: string;
  test: TaskFilter['test'] | null;
  /** Shown as bad when not zero. */
  tone?: 'bad';
};

const sum = <T>(arr: T[], f: (x: T) => number) => arr.reduce((s, x) => s + f(x), 0);

export const kpisOf = (tasks: PrioritizedTask[]): Kpi[] => {
  const blocked = (t: PrioritizedTask) => t.status === 'Blocked';
  const overdue = (t: PrioritizedTask) => t.overdue;
  const review = (t: PrioritizedTask) => t.status === 'In Review';
  return [
    { id: 'all', value: tasks.length, label: 'משימות פתוחות באיטרציה', test: null },
    {
      id: 'blocked',
      value: tasks.filter(blocked).length,
      label: 'חסומות',
      test: blocked,
      tone: 'bad',
    },
    {
      id: 'overdue',
      value: tasks.filter(overdue).length,
      label: 'באיחור',
      test: overdue,
      tone: 'bad',
    },
    { id: 'review', value: tasks.filter(review).length, label: 'ממתינות לסקירה', test: review },
  ];
};

/** How many tasks are in each open status, leaving out the empty ones. */
export const countByStatus = (tasks: PrioritizedTask[]) =>
  OPEN_ORDER.map((status) => ({
    status,
    count: tasks.filter((t) => t.status === status).length,
  })).filter((x) => x.count);

export type PersonLoad = {
  id: string;
  name: string;
  total: number;
  parts: { s: TaskStatus; pts: number }[];
};

/** Each person's open points, by status, the most loaded first. */
export const loadsOf = (tasks: PrioritizedTask[]): PersonLoad[] =>
  [...new Map<string, string>(tasks.map((t) => [t.assigneeId, t.assignee])).entries()]
    .map(([id, name]) => {
      const mine = tasks.filter((t) => t.assigneeId === id);
      return {
        id,
        name,
        total: sum(mine, (t) => t.points),
        parts: OPEN_ORDER.map((s) => ({
          s,
          pts: sum(
            mine.filter((t) => t.status === s),
            (t) => t.points
          ),
        })),
      };
    })
    .sort((a, b) => b.total - a.total);

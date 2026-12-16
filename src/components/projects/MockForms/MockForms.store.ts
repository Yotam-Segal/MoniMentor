import type { ChangeEvent } from 'react';
import type { TaskStatus, TaskType } from '@shared/types.ts';

/** GET /api/mock/options — what the mock-data forms may offer. `editable` is false on real data. */
export type MockOptions = {
  editable: boolean;
  today: string;
  people: { id: string; fullName: string }[];
  sprints: string[];
  statuses?: TaskStatus[];
};

export const TASK_TYPE_OPTIONS: [TaskType, string][] = [
  ['Task', 'משימה'],
  ['Story', 'סיפור משתמש'],
  ['Bug', 'באג'],
];

/** The fields of a task form, as typed (numbers too). */
export type TaskValues = {
  title: string;
  description: string;
  type: string;
  assignee: string;
  sprint: string;
  points: string;
  due: string;
};

/** Ties a field to a key of the form's values. */
export type Bind = (key: string) => {
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
};

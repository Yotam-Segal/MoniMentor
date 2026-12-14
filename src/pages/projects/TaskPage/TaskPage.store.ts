import type { TaskType } from '@shared/types.ts';

// Jira's task types in Hebrew. A type that is not here is shown as Jira names it.
export const TYPE_HE: Partial<Record<TaskType, string>> = {
  Story: 'סיפור משתמש',
  Task: 'משימה',
  Bug: 'באג',
};

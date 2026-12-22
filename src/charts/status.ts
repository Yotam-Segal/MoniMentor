// The task statuses' Hebrew names and colours, the same on every screen.
import type { TaskStatus } from '@shared/types.ts';

// `Record<TaskStatus, …>` makes the compiler insist on a label and a colour for every status.
export const STATUS_HE: Record<TaskStatus, string> = {
  Done: 'הושלם',
  'In Review': 'בסקירה',
  'In Progress': 'בעבודה',
  Blocked: 'חסום',
  'To Do': 'לביצוע',
};
export const STATUS_COLOR: Record<TaskStatus, string> = {
  Done: 'var(--good)',
  'In Review': 'var(--violet)',
  'In Progress': 'var(--blue)',
  Blocked: 'var(--danger)',
  'To Do': 'var(--idle)',
};

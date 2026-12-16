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
  Done: '#4cc9a0',
  'In Review': '#a78bfa',
  'In Progress': '#5b8cff',
  Blocked: '#ff6b81',
  'To Do': '#5b6890',
};

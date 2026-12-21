import type { TaskStatus } from '@shared/types.ts';

/** The open statuses, most urgent first: the order of the donut and of each person's bar. */
export const OPEN_ORDER: TaskStatus[] = ['Blocked', 'In Review', 'In Progress', 'To Do'];

// The pace bars: what is needed, and what was done (green when on pace, red when behind).
export const PACE_COLOR = { needed: 'var(--warn)', onPace: 'var(--good)', behind: 'var(--danger)' };

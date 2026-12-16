import type { EventType, Severity } from '@shared/types.ts';

export const SEVERITY_LABEL: Record<Severity, string> = {
  high: 'דחוף',
  medium: 'שים לב',
  low: 'לידיעה',
};

export const EVENT_ICON: Partial<Record<EventType, string>> = {
  oneonone: '👥',
  review: '🔍',
  meeting: '📅',
};

// Headings of the open tasks table, in column order.
export const TASK_COLUMNS = ['מפתח', 'כותרת', 'סטטוס', 'נק׳', 'יעד'] as const;

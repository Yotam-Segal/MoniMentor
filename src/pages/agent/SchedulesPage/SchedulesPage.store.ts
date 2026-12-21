import type { ScheduleInput, ScheduleKind } from '@shared/types.ts';

export const KIND_LABEL: Record<ScheduleKind, string> = {
  daily: 'מסמך דיילי',
  weekly: 'תכנון שבועי',
  digest: 'סיכום הנהלה',
  meetings: 'תדריכים לפגישות היום',
  custom: 'בקשה חופשית',
};

/** The kinds written for one team. */
export const TEAM_KINDS: ScheduleKind[] = ['daily', 'weekly'];

/** Sunday … Saturday. */
export const DAY_LABELS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

// A new schedule: the daily, Sunday to Thursday at eight.
export const EMPTY_SCHEDULE: ScheduleInput = {
  name: '',
  kind: 'daily',
  teamId: '',
  prompt: '',
  days: [0, 1, 2, 3, 4],
  time: '08:00',
};

// How often the list is read again, for runs that happened on the server meanwhile.
export const REFRESH_MS = 30000;

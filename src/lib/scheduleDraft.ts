// Carries a not-yet-saved schedule from a chat to the schedules screen, where the user completes and saves it.
import type { ScheduleInput } from '@shared/types.ts';

let draft: Partial<ScheduleInput> | null = null;

const openWith = (values: Partial<ScheduleInput>): void => {
  draft = values;
  window.location.hash = '#/schedules';
};

/** A schedule that answers this request of the chat. */
export const startDraft = (prompt: string): void =>
  openWith({ kind: 'custom', prompt: prompt.slice(0, 2000), name: prompt.slice(0, 40) });

/** A schedule that prepares the meetings of each day. */
export const startMeetingsDraft = (): void => openWith({ kind: 'meetings' });

/** The waiting draft, once. */
export const takeDraft = (): Partial<ScheduleInput> | null => {
  const value = draft;
  draft = null;
  return value;
};

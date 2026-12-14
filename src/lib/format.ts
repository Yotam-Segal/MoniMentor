// Date formatting shared by the screens. Dates are `YYYY-MM-DD`, read at noon so no time zone moves them a day.
import type { ISODate } from '@shared/types.ts';

const at = (d: ISODate) => new Date(`${d}T12:00:00`);
const format = (d: ISODate, options: Intl.DateTimeFormatOptions) =>
  at(d).toLocaleDateString('he-IL', options);

/** 24.12 */
export const shortDate = (d: ISODate): string => format(d, { day: 'numeric', month: 'numeric' });

/** 24.12.2026 */
export const numericDate = (d: ISODate): string =>
  format(d, { day: 'numeric', month: 'numeric', year: 'numeric' });

/** 24 בדצמבר 2026, or — when there is no date */
export const longDate = (d: ISODate | null | undefined): string =>
  d ? format(d, { day: 'numeric', month: 'long', year: 'numeric' }) : '—';

/** יום חמישי */
export const weekday = (d: ISODate): string => format(d, { weekday: 'long' });

/** יום חמישי, 24.12 */
export const weekdayDate = (d: ISODate): string =>
  format(d, { weekday: 'long', day: 'numeric', month: 'numeric' });

/** 24.12.2026, 14:05 — for a full timestamp such as "synced at". */
export const dateTime = (iso: string): string =>
  new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });

/** 24.12.26 — a date, or the day of a full timestamp. */
export const compactDate = (d: ISODate | string): string =>
  (d.length === 10 ? at(d) : new Date(d)).toLocaleDateString('he-IL', {
    day: 'numeric',
    month: 'numeric',
    year: '2-digit',
  });

/** 24.12, 14:05 — when something happened, from a timestamp. */
export const shortDateTime = (t: number | string): string =>
  new Date(t).toLocaleString('he-IL', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** 24.12.26, 14:05 */
export const compactDateTime = (t: number | string): string =>
  new Date(t).toLocaleString('he-IL', {
    day: 'numeric',
    month: 'numeric',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

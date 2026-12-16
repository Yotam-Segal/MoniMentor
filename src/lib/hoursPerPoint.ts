// "Hours of work per story point": chosen on the schedule page, kept in the browser, and used by the idea wizard too.
const KEY = 'mm.hoursPerPoint';
export const DEFAULT_HOURS_PER_POINT = 4;

export function readHoursPerPoint(): number {
  try {
    return Number(localStorage.getItem(KEY)) || DEFAULT_HOURS_PER_POINT;
  } catch {
    return DEFAULT_HOURS_PER_POINT;
  }
}

/** Keeps the value between half an hour and 40 hours, saves it, and returns it. */
export function saveHoursPerPoint(value: string): number {
  const n = Math.min(40, Math.max(0.5, Number(value) || 0.5));
  try {
    localStorage.setItem(KEY, String(n));
  } catch {
    /* not persisted */
  }
  return n;
}

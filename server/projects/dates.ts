// Arithmetic on YYYY-MM-DD dates for the graphs, read at noon so no time zone moves them.
export const day = (date: string): number => Date.parse(`${date}T12:00:00Z`);
export const addDays = (date: string, days: number): string =>
  new Date(day(date) + days * 86400000).toISOString().slice(0, 10);
/** The Sunday that starts the week of the date. */
export const weekOf = (date: string): string => addDays(date, -new Date(day(date)).getUTCDay());

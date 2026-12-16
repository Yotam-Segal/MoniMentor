import type { Health, SourceStatus } from '@shared/types.ts';

/** The badge of a source: a sync error, not connected, connected, or saved but not yet synced. */
export function sourceState(s: SourceStatus): { health: Health; label: string } {
  if (s.error) return { health: 'at_risk', label: 'שגיאת סנכרון' };
  if (!s.configured) return { health: 'watch', label: 'לא מחובר' };
  if (s.syncedAt) return { health: 'on_track', label: 'מחובר' };
  return { health: 'watch', label: 'מוגדר, טרם נבדק' };
}

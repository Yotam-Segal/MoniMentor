import type { Health } from '@shared/types.ts';

// The words for a sprint's health. The colours come from the global `.health` badge, shared by many screens.
export const HEALTH_LABEL: Record<Health, string> = {
  on_track: 'בקצב',
  watch: 'שים לב',
  at_risk: 'בסיכון',
};

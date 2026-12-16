import type { Health } from '@shared/types.ts';
import { HEALTH_LABEL } from './ProjectHealth.store.ts';

// A sprint's health as a coloured badge: on track, watch, or at risk.
export default function HealthBadge({ health }: { health: Health }) {
  return <span className={`health ${health}`}>{HEALTH_LABEL[health]}</span>;
}

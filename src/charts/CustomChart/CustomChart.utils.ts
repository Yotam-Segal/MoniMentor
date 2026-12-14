import { shortDate } from '@/lib/format.ts';
import type { ChartGroup, ChartSpec } from '@shared/types.ts';
import { STATUS_COLOR } from '../status.ts';
import { OTHER, SERIES, UNIT } from './CustomChart.store.ts';

/** A status keeps its colour; other categories take theirs from the series by slot. */
export const colorOf = (c: ChartGroup): string =>
  c.status
    ? STATUS_COLOR[c.status]
    : c.slot !== undefined && c.slot < SERIES.length
      ? SERIES[c.slot]
      : OTHER;

export const fmt = (v: number | null): string => (v === null ? '—' : v.toLocaleString('he-IL'));

export const unitOf = (spec: ChartSpec): string =>
  spec.measure === 'count' ? (spec.source === 'tasks' ? 'משימות' : 'קומיטים') : UNIT[spec.measure];

export const labelOf = (g: ChartGroup): string => (g.date ? shortDate(g.label) : g.label);

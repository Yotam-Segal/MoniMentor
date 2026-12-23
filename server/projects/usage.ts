// The graphs of how a system is used (Matomo): daily totals per site, so they are computed apart from tasks and commits.
import { need } from '@server/core/errors.ts';
import { REPORT_DATE, usage } from '@server/core/data.ts';
import { addDays, weekOf } from '@server/projects/dates.ts';
import type { ChartData, ChartGroup, ChartSpec, UsageSummary } from '@shared/types.ts';

type Source = 'visits' | 'pages' | 'events';
type Row = { site: string; date: string; [field: string]: string | number };
type Measure = { source: Source; value: string; per?: string; scale?: number };

// How each measure is computed from the daily rows: a sum, or a sum divided by the sum of `per`.
// Unique visitors cannot be added up between days: by day they are only an average, and per week they are
// taken as Matomo counted them (`weeks`).
const MEASURES: Record<string, Measure> = {
  visits: { source: 'visits', value: 'visits' },
  unique_visitors: { source: 'visits', value: 'visitors' },
  daily_visitors: { source: 'visits', value: 'visitors', per: 'days' },
  visit_minutes: { source: 'visits', value: 'seconds', per: 'visits', scale: 1 / 60 },
  bounce_rate: { source: 'visits', value: 'bounces', per: 'visits', scale: 100 },
  pageviews: { source: 'pages', value: 'views' },
  page_seconds: { source: 'pages', value: 'seconds', per: 'views' },
  load_seconds: { source: 'pages', value: 'loadMs', per: 'views', scale: 1 / 1000 },
  events: { source: 'events', value: 'count' },
};

export const USAGE_SOURCES: Record<Source, { measures: string[]; groups: string[] }> = {
  visits: {
    measures: ['visits', 'unique_visitors', 'daily_visitors', 'visit_minutes', 'bounce_rate'],
    groups: ['none', 'date'],
  },
  pages: {
    measures: ['pageviews', 'page_seconds', 'load_seconds'],
    groups: ['none', 'page', 'date'],
  },
  events: { measures: ['events'], groups: ['none', 'action', 'category', 'date'] },
};

const WEEKLY = 'unique_visitors';

export const isUsage = (source: unknown): boolean => String(source) in USAGE_SOURCES;

const rowsOf = (source: Source, siteIds: string[]): Row[] =>
  (usage[source] as unknown as Row[]).filter((row) => siteIds.includes(row.site));

const weekRows = (siteIds: string[]): Row[] =>
  usage.weeks
    .filter((row) => siteIds.includes(row.site))
    .map(({ site, week, visitors }) => ({ site, date: week, visitors }));

// What a filter of items refers to: screen names in `pages`, event names in `events`.
const ITEM_FIELD: Partial<Record<Source, string>> = { pages: 'page', events: 'action' };

/** The screen and event names of these sites. */
export function usageVocabulary(siteIds: string[]): { screens: string[]; events: string[] } {
  const unique = (source: Source, field: string) => [
    ...new Set(rowsOf(source, siteIds).map((row) => String(row[field]))),
  ];
  return { screens: unique('pages', 'page'), events: unique('events', 'action') };
}

/** Checks a usage definition and returns it in its saved form. The messages go back to the model. */
export function checkUsageSpec(siteIds: string[], input: Record<string, unknown>): ChartSpec {
  need(siteIds.length, 'no Matomo site is linked to this project, so there is no usage data');
  const title = String(input.title ?? '').trim();
  need(title && title.length <= 100, 'title is required, up to 100 characters');
  const source = input.source as Source;
  const chart = input.chart as ChartSpec['chart'];
  const measure = String(input.measure);
  const group = String(input.group_by);
  const { measures, groups } = USAGE_SOURCES[source];
  need(measures.includes(measure), `measure for ${source} must be one of ${measures}`);
  need(groups.includes(group), `group_by for ${source} must be one of ${groups}`);
  need(
    ['bar', 'donut', 'line', 'stat'].includes(chart),
    'usage graphs are bar, donut, line or stat'
  );
  if (chart === 'line') need(group === 'date', 'a line chart needs group_by date');
  if (chart === 'stat') need(group === 'none', 'stat takes group_by none');
  if (chart === 'bar') need(group !== 'none', 'a bar chart needs group_by');
  const additive = !MEASURES[measure].per && measure !== WEEKLY;
  if (measure === WEEKLY)
    need(
      group === 'date' && input.interval === 'week' && (chart === 'line' || chart === 'bar'),
      'unique_visitors is counted per week: a bar or line chart, group_by date, interval week'
    );
  if (chart === 'donut')
    need(
      group !== 'none' && group !== 'date' && additive,
      'a donut needs a category in group_by and a count or sum measure'
    );
  need(
    input.split_by === 'none' && input.overdue === 'any',
    'usage data cannot be split or overdue'
  );
  need(
    ['status', 'type', 'sprint', 'assignee', 'project'].every((filter) => !input[filter]),
    'usage data cannot be filtered by status, type, sprint, person or project'
  );
  need(['day', 'week'].includes(String(input.interval)), 'interval must be day or week');
  const lastDays = Number(input.last_days);
  need(
    Number.isInteger(lastDays) && lastDays >= 0 && lastDays <= 730,
    'last_days must be 0 (no limit) to 730'
  );

  const items = String(input.items ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length) {
    const field = ITEM_FIELD[source];
    need(field, 'items filters only pages (screen names) or events (event names)');
    const known = new Set(rowsOf(source, siteIds).map((row) => row[field]));
    const unknown = items.filter((item) => !known.has(item));
    need(!unknown.length, `unknown items: ${unknown}. Available: ${[...known].join(', ')}`);
  }

  return {
    title,
    chart,
    source,
    measure,
    group_by: group,
    split_by: 'none',
    interval: String(input.interval),
    cumulative: Boolean(input.cumulative) && chart === 'line' && additive,
    items: items.join(','),
    last_days: lastDays,
  };
}

function measureOf(rows: Row[], measure: string): number | null {
  const { value, per, scale = 1 } = MEASURES[measure];
  const sum = (field: string) => rows.reduce((total, row) => total + Number(row[field]), 0);
  const divisor = !per ? 1 : per === 'days' ? new Set(rows.map((row) => row.date)).size : sum(per);
  if (per && !divisor) return null;
  return Math.round(((sum(value) * scale) / divisor) * 10) / 10;
}

function series(spec: ChartSpec, rows: Row[]): ChartData['points'] {
  if (!rows.length) return [];
  const weekly = spec.interval === 'week';
  const bucket = (date: string) => (weekly ? weekOf(date) : date);
  const first = rows.map((row) => row.date).sort()[0];
  const points: ChartData['points'] = [];
  let total = 0;
  for (
    let from = bucket(first);
    from <= REPORT_DATE && points.length < 160;
    from = addDays(from, weekly ? 7 : 1)
  ) {
    let value = measureOf(
      rows.filter((row) => bucket(row.date) === from),
      spec.measure
    );
    if (spec.cumulative) value = total = Math.round((total + (value ?? 0)) * 10) / 10;
    points.push({ date: from, value: value ?? 0 });
  }
  return points;
}

export function computeUsage(siteIds: string[], spec: ChartSpec): ChartData {
  const source = spec.source as Source;
  const from = spec.last_days ? addDays(REPORT_DATE, 1 - Number(spec.last_days)) : '';
  const wanted = String(spec.items ?? '')
    .split(',')
    .filter(Boolean);
  const weekly = spec.measure === WEEKLY;
  const all = weekly ? weekRows(siteIds) : rowsOf(source, siteIds);
  // A week is kept whole when the period starts inside it.
  const since = weekly && from ? weekOf(from) : from;
  const rows = all.filter(
    (row) =>
      row.date >= since && (!wanted.length || wanted.includes(String(row[ITEM_FIELD[source]])))
  );
  if (spec.chart === 'stat') return { value: measureOf(rows, spec.measure), count: rows.length };
  if (spec.chart === 'line')
    return { points: series(spec, rows), weekly: spec.interval === 'week' };

  const field = spec.group_by;
  if (field === 'date') {
    const groups = series(spec, rows).map((point) => ({
      key: point.date,
      label: point.date,
      date: true,
      value: point.value,
      parts: [] as ChartGroup[],
    }));
    return { groups: groups.slice(-40) };
  }
  // A colour belongs to the screen or event itself, so a filter never repaints it.
  const order = [...new Set(all.map((row) => String(row[field])))].sort();
  let groups: ChartGroup[] = [...new Set(rows.map((row) => String(row[field])))]
    .map((key) => ({
      key,
      label: key,
      slot: order.indexOf(key),
      value: measureOf(
        rows.filter((row) => row[field] === key),
        spec.measure
      ),
      parts: [] as ChartGroup[],
    }))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  if (spec.chart === 'donut' && groups.length > 7)
    groups = [
      ...groups.slice(0, 6),
      {
        key: 'other',
        label: 'אחר',
        other: true,
        value: groups.slice(6).reduce((total, group) => total + group.value, 0),
        parts: [],
      },
    ];
  return { groups: groups.slice(0, 40) };
}

/** This week's numbers of these sites. A partial week is compared with the same days of the week before. */
export function usageSummary(siteIds: string[]): UsageSummary | null {
  if (!siteIds.length) return null;
  const from = weekOf(REPORT_DATE);
  const before = addDays(from, -7);
  const total = (source: Source, field: string, start: string, end: string) =>
    rowsOf(source, siteIds)
      .filter((row) => row.date >= start && row.date <= end)
      .reduce((sum, row) => sum + Number(row[field]), 0);
  const thisWeek = (source: Source, field: string) => total(source, field, from, REPORT_DATE);
  const sameDaysBefore = (source: Source, field: string) =>
    total(source, field, before, addDays(REPORT_DATE, -7));
  const visitorsOf = (week: string) =>
    usage.weeks
      .filter((row) => row.week === week && siteIds.includes(row.site))
      .reduce((sum, row) => sum + row.visitors, 0);
  return {
    from,
    visitors: visitorsOf(from),
    visitorsLastWeek: visitorsOf(before),
    visits: thisWeek('visits', 'visits'),
    visitsBefore: sameDaysBefore('visits', 'visits'),
    pageviews: thisWeek('pages', 'views'),
    pageviewsBefore: sameDaysBefore('pages', 'views'),
    actions: thisWeek('events', 'count'),
    actionsBefore: sameDaysBefore('events', 'count'),
    sites: siteIds.length,
  };
}

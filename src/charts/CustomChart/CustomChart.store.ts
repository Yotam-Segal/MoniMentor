// Categorical hues for the dark surface, in their fixed order (checked for colour-blind separation).
export const SERIES = [
  '#338ced',
  '#e76624',
  '#00a888',
  '#d28e05',
  '#e24d8b',
  '#0aac23',
  '#9887ef',
  '#eb6263',
];
/** For a category past the series colours. */
export const OTHER = '#7c7c86';

// What a measure counts, under its numbers. A count says tasks or commits by its source.
export const UNIT: Record<string, string> = {
  count: '',
  points: 'נק׳',
  avg_days_to_close: 'ימים בממוצע',
  remaining_points: 'נק׳ שנותרו',
  remaining_count: 'משימות שנותרו',
  additions: 'שורות שנוספו',
  deletions: 'שורות שנמחקו',
  lines_changed: 'שורות ששונו',
  files: 'קבצים',
  visits: 'ביקורים',
  unique_visitors: 'משתמשים ייחודיים',
  daily_visitors: 'משתמשים ביום, בממוצע',
  visit_minutes: 'דקות לביקור, בממוצע',
  bounce_rate: '% ביקורים שעזבו מיד',
  pageviews: 'צפיות',
  page_seconds: 'שניות במסך, בממוצע',
  load_seconds: 'שניות טעינה, בממוצע',
  events: 'פעולות',
};

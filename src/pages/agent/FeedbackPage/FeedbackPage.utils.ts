import type { FeedbackItem } from '@shared/types.ts';

// Quote every cell and neutralise leading = + - @ so Excel never treats chat text as a formula.
const cell = (v: unknown): string => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

// Downloads the ratings as a CSV file that Excel opens in Hebrew (UTF-8 with a BOM).
export function exportCsv(items: FeedbackItem[]): void {
  const rows = [
    ['תאריך', 'דירוג', 'סיבה', 'שאלה', 'תשובה'],
    ...items.map((f) => [
      f.at,
      f.rating === 'up' ? 'לייק' : 'דיסלייק',
      f.reason,
      f.question,
      f.answer,
    ]),
  ];
  const blob = new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'monimentor-feedback.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

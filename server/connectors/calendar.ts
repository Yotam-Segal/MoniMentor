// Outlook calendar through the "published calendar" ICS link (read-only, own calendar only).
import { AppError } from '@server/core/errors.ts';
import ical from 'node-ical';
import { local, today, shiftDays } from './util.ts';
import { httpRequest, isTlsError, untrustedCertificateMessage } from '@server/core/trust.ts';

const PAST_DAYS = 60;
const FUTURE_DAYS = 90;
const text = (v) => (typeof v === 'string' ? v : (v?.val ?? ''));
// All-day entries are calendar dates, not instants, and node-ical builds them at local midnight.
const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ICS text -> events in the same shape as the mock calendar.
export function parseCalendar(ics, now = today()) {
  const from = shiftDays(now, -PAST_DAYS);
  const to = shiftDays(now, FUTURE_DAYS);
  const events = [];

  const add = (ev, start, end, allDay) => {
    if (
      ev.status === 'CANCELLED' ||
      ev['MICROSOFT-CDO-BUSYSTATUS'] === 'FREE' ||
      ev.transparency === 'TRANSPARENT'
    )
      return;
    const title = text(ev.summary) || 'פגישה';
    const base = {
      title,
      type: /1[- ]?on[- ]?1|1:1|אחד על אחד/i.test(title) ? 'oneonone' : 'meeting',
    };
    const push = (date, s, e) => {
      if (date >= from && date <= to)
        events.push({ id: `${ev.uid}-${date}-${s}`, date, start: s, end: e, ...base });
    };
    if (allDay) {
      const first = ymd(start);
      const last = ymd(end); // exclusive
      for (let d = first; d === first || d < last; d = shiftDays(d, 1)) push(d, '00:00', '23:59');
      return;
    }
    const a = local(start);
    const b = local(end);
    for (let d = a.date; d <= b.date; d = shiftDays(d, 1)) {
      const s = d === a.date ? a.time : '00:00';
      const e = d === b.date ? b.time : '23:59';
      if (e > s) push(d, s, e);
    }
  };

  for (const ev of Object.values(ical.sync.parseICS(ics))) {
    if (ev.type !== 'VEVENT') continue;
    const instances = ical.expandRecurringEvent(ev, {
      from: new Date(`${from}T00:00:00Z`),
      to: new Date(`${to}T23:59:59Z`),
      expandOngoing: true,
    });
    for (const i of instances) add(i.event, i.start, i.end ?? i.start, i.isFullDay);
  }
  return events.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

export async function fetchCalendar(cfg) {
  const url = cfg.url.trim().replace(/^webcal:/i, 'https:');
  if (!/^https:\/\//i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(url))
    throw new AppError('קישור היומן חייב להתחיל ב-https:// או webcal://');
  let res;
  try {
    res = await httpRequest(url, { timeoutMs: 30000, caCertPath: cfg.caCertPath || null });
  } catch (err) {
    if (isTlsError(err)) throw new AppError(untrustedCertificateMessage('היומן', url));
    // The link itself is a secret, so it never appears in errors.
    throw new AppError('לא ניתן להגיע לקישור היומן');
  }
  if (!res.ok) throw new AppError(`קישור היומן החזיר HTTP ${res.status}`);
  const ics = res.text;
  if (!ics.includes('BEGIN:VCALENDAR'))
    throw new AppError('הקישור לא מחזיר קובץ יומן (צריך את קישור ה-ICS ולא את קישור ה-HTML)');
  return { events: parseCalendar(ics) };
}

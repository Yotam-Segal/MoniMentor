import {
  calendar,
  recurring,
  calendarIds,
  team,
  MODE,
  ME_ID,
  icsCache,
  outlookCache,
} from '@server/core/data.ts';
import type { CalendarAccess } from '@shared/types.ts';

// Everything that needs a person's schedule goes through getEvents(). Mock mode simulates Outlook; live mode
// holds my own calendar and the ones shared with me (connectors/exchange.ts or microsoft.ts, or calendar.ts for the ICS link).
export const hasCalendar = (personId: string): boolean => !calendarIds || calendarIds.has(personId);

// Why a calendar is or is not available, for the screens.
export const calendarAccess = (personId: string): CalendarAccess => {
  const email = team.find((p) => p.id === personId)?.email ?? null;
  const status: CalendarAccess['status'] = hasCalendar(personId)
    ? 'ok'
    : personId === ME_ID || !outlookCache()
      ? 'not-connected'
      : email
        ? 'no-access'
        : 'no-email';
  const known =
    status === 'ok'
      ? []
      : (outlookCache()?.data.calendars ?? []).map((c) => ({
          owner: c.owner,
          email: c.email,
        }));
  return { status, email, isMe: personId === ME_ID, known };
};

export const source = (personId) => {
  if (MODE !== 'live') return 'Outlook (הדמיה)';
  if (!hasCalendar(personId)) return 'אין גישה ליומן';
  return personId === ME_ID ? 'Outlook' : 'Outlook (יומן משותף)';
};

// In mock mode the user may look at their own synced calendar instead of the mock one. Display only:
// the agents and the chat keep reading the mock calendar through getEvents().
export const ownCalendar = (personId) => {
  if (MODE !== 'mock' || personId !== ME_ID) return null;
  const outlook = outlookCache();
  const cached = outlook ?? icsCache();
  const events = outlook ? outlook.data.own : cached?.data.events;
  return (
    cached && {
      syncedAt: cached.syncedAt,
      between: (from, to) =>
        events
          .filter((e) => e.date >= from && e.date <= to)
          .map((e) => ({ ...e, people: [personId] })),
    }
  );
};

const noon = (d) => new Date(`${d}T12:00:00`);
export const addDays = (d, n) => {
  const x = noon(d);
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};
export const dayOfWeek = (d) => noon(d).getDay(); // 0 = Sunday

// All events of a person between two dates (inclusive), sorted by time.
export function getEvents(personId, from, to) {
  const events = calendar.filter(
    (e) => e.people.includes(personId) && e.date >= from && e.date <= to
  );
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const dow = dayOfWeek(date);
    for (const r of recurring) {
      const id = `${r.id}-${date}`;
      // An edited occurrence lives in `calendar` and replaces the generated one, also when it was moved.
      if (
        r.days.includes(dow) &&
        r.people.includes(personId) &&
        !calendar.some((e) => e.id === id)
      ) {
        events.push({
          id,
          date,
          start: r.start,
          end: r.end,
          title: r.title,
          type: r.type,
          people: r.people,
        });
      }
    }
  }
  return events.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

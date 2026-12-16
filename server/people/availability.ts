import { MODE, team, jira, orgMembers, REPORT_DATE } from '@server/core/data.ts';
import {
  getEvents,
  addDays,
  dayOfWeek,
  source,
  ownCalendar,
  hasCalendar,
  calendarAccess,
} from './events.ts';
import { today } from '@server/connectors/util.ts';
import type { CalendarAccess, Capacity, ScheduleView } from '@shared/types.ts';

// Working assumptions: 09:30–17:00, Sunday–Thursday.
export const WORKDAY = { start: '09:30', end: '17:00' };
const WORK_DOWS = [0, 1, 2, 3, 4];

const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const DAY_START = toMin(WORKDAY.start);
const DAY_END = toMin(WORKDAY.end);
const hours = (min) => Math.round((min / 60) * 100) / 100;
const weekStart = (d) => addDays(d, -dayOfWeek(d));

// Busy time = union of meetings clipped to the working day (overlapping meetings are not counted twice).
function dayLoad(date, events) {
  const intervals = events
    .map((e) => [Math.max(toMin(e.start), DAY_START), Math.min(toMin(e.end), DAY_END)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const busy = [];
  for (const [a, b] of intervals) {
    const last = busy[busy.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else busy.push([a, b]);
  }
  const free = [];
  let cursor = DAY_START;
  for (const [a, b] of busy) {
    if (a > cursor) free.push([cursor, a]);
    cursor = b;
  }
  if (cursor < DAY_END) free.push([cursor, DAY_END]);
  const busyMin = busy.reduce((s, [a, b]) => s + b - a, 0);
  return {
    date,
    events,
    busyHours: hours(busyMin),
    freeHours: hours(DAY_END - DAY_START - busyMin),
    freeSlots: free.map(([a, b]) => ({ start: toTime(a), end: toTime(b) })),
  };
}

export function daysBetween(personId, from, to, read = (f, t) => getEvents(personId, f, t)) {
  const events = read(from, to);
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (WORK_DOWS.includes(dayOfWeek(d)))
      days.push(
        dayLoad(
          d,
          events.filter((e) => e.date === d)
        )
      );
  }
  return days;
}

const sum = (arr, f) => Math.round(arr.reduce((s, x) => s + f(x), 0) * 100) / 100;
const activeSprint = () => jira.sprints.find((s) => s.state === 'active');
const openSprintTasks = (id) =>
  jira.tickets.filter(
    (t) => t.assignee === id && t.status !== 'Done' && t.sprint === activeSprint().name
  );

// Free time left until the sprint ends, and the open work that has to fit into it.
function capacity(personId: string): Capacity {
  const sprint = activeSprint();
  const days = daysBetween(personId, REPORT_DATE, sprint.end);
  const tasks = openSprintTasks(personId)
    .map((t) => ({
      key: t.key,
      title: t.title,
      status: t.status,
      points: t.points,
      due: t.due ?? null,
      // free hours available until the task's own deadline (or the sprint end)
      freeUntilDue: sum(
        days.filter((d) => d.date <= (t.due && t.due >= REPORT_DATE ? t.due : sprint.end)),
        (d) => d.freeHours
      ),
      overdue: Boolean(t.due && t.due < REPORT_DATE),
    }))
    .sort((a, b) => (a.due ?? sprint.end).localeCompare(b.due ?? sprint.end));
  return {
    sprint: sprint.name,
    until: sprint.end,
    workdays: days.length,
    freeHours: sum(days, (d) => d.freeHours),
    openPoints: sum(tasks, (t) => t.points),
    tasks,
  };
}

const fullName = (id) => team.find((p) => p.id === id)?.fullName ?? id;

export function personSchedule(
  personId: string,
  week?: string,
  { mine = false } = {}
): ScheduleView | null {
  const person = team.find((p) => p.id === personId);
  if (!person) return null;
  const own = mine ? ownCalendar(personId) : null;
  const now = own ? today() : REPORT_DATE;
  const from = weekStart(/^\d{4}-\d{2}-\d{2}$/.test(week ?? '') ? week : now);
  const to = addDays(from, 4);
  // Without access nothing is known: showing empty days would read as "free".
  const access: CalendarAccess = own ? { status: 'ok' } : calendarAccess(personId);
  const known = access.status === 'ok';
  const days = (known ? daysBetween(personId, from, to, own?.between) : []).map((d) => ({
    ...d,
    events: d.events.map((e) => ({
      ...e,
      with: e.people.filter((x) => x !== personId).map(fullName),
      attendees: e.people.map((x) => ({ id: x, fullName: fullName(x) })),
    })),
  }));
  const editable = MODE === 'mock' && !own;

  // Sprint capacity is mock data, so it is not mixed with the real calendar.
  const reports = own ? [] : team.filter((p) => p.managerId === personId);
  return {
    source: own ? 'היומן שלי (Outlook)' : source(personId),
    access,
    person: {
      id: person.id,
      fullName: person.fullName,
      role: person.role,
      photo: person.photo ?? null,
    },
    today: now,
    workday: { ...WORKDAY, hours: hours(DAY_END - DAY_START) },
    week: { from, to, previous: addDays(from, -7), next: addDays(from, 7) },
    days,
    editable,
    invitees: editable ? orgMembers().map((p) => ({ id: p.id, fullName: p.fullName })) : [],
    weekFree: known ? sum(days, (d) => d.freeHours) : null,
    weekBusy: sum(days, (d) => d.busyHours),
    capacity: own || !known ? null : capacity(personId),
    team: reports.map((r) => {
      if (!hasCalendar(r.id)) return { id: r.id, fullName: r.fullName, noAccess: true };
      const c = capacity(r.id);
      return {
        id: r.id,
        fullName: r.fullName,
        weekFree: sum(daysBetween(r.id, from, to), (d) => d.freeHours),
        sprintFree: c.freeHours,
        openPoints: c.openPoints,
      };
    }),
  };
}

// Compact availability summary for the chat agent.
export function capacityContext() {
  const from = weekStart(REPORT_DATE);
  const next = addDays(from, 7);
  // Only people whose calendar is available are listed.
  const lines = orgMembers()
    .filter((p) => hasCalendar(p.id))
    .map((p) => {
      const free = (start) => sum(daysBetween(p.id, start, addDays(start, 4)), (d) => d.freeHours);
      const c = capacity(p.id);
      return `${p.fullName} | ${free(from)} | ${free(next)} | ${c.freeHours} | ${c.openPoints}`;
    });
  return `\n\nזמינות לפי יומני Outlook (יום עבודה ${WORKDAY.start}–${WORKDAY.end}, ראשון עד חמישי).
שם | שעות פנויות השבוע | שעות פנויות בשבוע הבא | שעות פנויות עד סוף האיטרציה | נקודות פתוחות באיטרציה:
${lines.join('\n')}`;
}

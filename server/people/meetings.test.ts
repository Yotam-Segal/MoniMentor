// Editing the simulated calendar, and the free time computed from it.
// c1 has no recurring meetings, and the week of Sunday 2027-03-07 holds nothing but recurring ones.
import { beforeEach, expect, test } from 'vitest';
import { setMode } from '@server/core/data.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import { daysBetween } from './availability.ts';
import { getEvents } from './events.ts';
import { createMeeting, deleteMeeting, isDate, resetMeeting, updateMeeting } from './meetings.ts';

const SUNDAY = '2027-03-07';
const TUESDAY = '2027-03-09';
const FRIDAY = '2027-03-12';
const NEXT_SUNDAY = '2027-03-14';
const meeting = { title: 'תכנון', date: SUNDAY, start: '10:00', end: '11:00', people: ['c1'] };
const eventsOf = (id: string, date = SUNDAY) => getEvents(id, date, date);
const sundayOf = (id: string) => daysBetween(id, SUNDAY, SUNDAY)[0];

beforeEach(startClean);

test('a date must exist in the calendar', () => {
  expect(isDate('2028-02-29')).toBe(true);
  expect(isDate('2027-02-29')).toBe(false);
  expect(isDate('7/3/2027')).toBe(false);
  expect(isDate(undefined)).toBe(false);
});

test('a meeting is created, moved and deleted', () => {
  createMeeting(meeting);
  const { id } = eventsOf('c1')[0];
  updateMeeting(id, { ...meeting, start: '12:00', end: '13:00' });
  expect(eventsOf('c1').map((e) => e.start)).toEqual(['12:00']);
  deleteMeeting(id);
  expect(eventsOf('c1')).toEqual([]);
});

test('a meeting that makes no sense is refused', async () => {
  const refuse = (change: object, message: string) =>
    expectRefusal(() => createMeeting({ ...meeting, ...change }), message);
  await refuse({ title: ' ' }, 'צריך נושא');
  await refuse({ date: '2027-02-30' }, 'תאריך לא תקין');
  await refuse({ date: FRIDAY }, 'ראשון–חמישי');
  await refuse({ start: '25:00' }, 'שעה לא תקינה');
  await refuse({ end: '10:00' }, 'אחרי שעת ההתחלה');
  await refuse({ start: '18:00', end: '19:00' }, 'ליום העבודה');
  await refuse({ people: [] }, 'משתתף אחד');
  await refuse({ people: ['c1', 'zz'] }, 'משתתף אחד');
  await expectRefusal(() => deleteMeeting('zz'), 'לא נמצאה', 404);
});

test('one occurrence of a recurring meeting is deleted without the others', () => {
  const ids = (date: string) => eventsOf('d0', date).map((e) => e.id);
  deleteMeeting(`r3-${SUNDAY}`);
  expect(ids(SUNDAY)).toEqual([]);
  expect(ids(NEXT_SUNDAY)).toEqual([`r3-${NEXT_SUNDAY}`]);
});

test('an edited occurrence goes back to the original', async () => {
  const id = `r3-${SUNDAY}`;
  await expectRefusal(() => resetMeeting(id), 'אין שינויים');
  updateMeeting(id, { ...meeting, people: ['d0'], start: '13:00', end: '14:00' });
  expect(eventsOf('d0').map((e) => e.start)).toEqual(['13:00']);
  resetMeeting(id);
  expect(eventsOf('d0').map((e) => e.start)).toEqual(['10:00']);
});

test('a moved occurrence does not stay on its old day as well', () => {
  updateMeeting(`r3-${SUNDAY}`, { ...meeting, people: ['d0'], date: TUESDAY });
  expect(eventsOf('d0')).toEqual([]);
  expect(eventsOf('d0', TUESDAY).map((e) => e.id)).toEqual([`r3-${SUNDAY}`]);
});

test('real calendars are not edited here', async () => {
  setMode('live');
  await expectRefusal(() => createMeeting(meeting), 'רק פגישות דמה');
});

test('overlapping meetings are counted once', () => {
  createMeeting(meeting);
  createMeeting({ ...meeting, start: '10:30', end: '12:00' });
  expect(sundayOf('c1')).toMatchObject({
    busyHours: 2,
    freeHours: 5.5,
    freeSlots: [
      { start: '09:30', end: '10:00' },
      { start: '12:00', end: '17:00' },
    ],
  });
});

test('only the part of a meeting inside the work day counts', () => {
  createMeeting({ ...meeting, start: '08:00', end: '10:30' });
  createMeeting({ ...meeting, start: '16:00', end: '19:00' });
  expect(sundayOf('c1')).toMatchObject({ busyHours: 2, freeHours: 5.5 });
});

test('Friday and Saturday are not work days', () => {
  const dates = daysBetween('c1', SUNDAY, NEXT_SUNDAY).map((d) => d.date.slice(-2));
  expect(dates).toEqual(['07', '08', '09', '10', '11', '14']);
});

import { randomUUID } from 'node:crypto';
import { MODE, calendar, recurring, team, saveMeetingEdit } from '../core/data.js';
import { dayOfWeek } from './events.js';
import { WORKDAY } from './availability.js';

// Editing the simulated calendar. Real calendars are read-only here: they are changed in Outlook.
export class MeetingError extends Error {}
const need = (cond, message) => {
  if (!cond) throw new MeetingError(message);
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isDate = (d) => typeof d === 'string' && DATE.test(d) && new Date(`${d}T12:00:00Z`).toJSON()?.startsWith(d) === true;

function findMeeting(id) {
  const event = calendar.find((e) => e.id === id);
  if (event) return event.deleted ? null : event;
  const [, ruleId, date] = id.match(/^(.+)-(\d{4}-\d{2}-\d{2})$/) ?? [];
  const rule = recurring.find((r) => r.id === ruleId);
  return rule && isDate(date) && rule.days.includes(dayOfWeek(date)) ? { ...rule, id, date } : null;
}

const needMock = () => need(MODE === 'mock', 'אפשר לערוך רק פגישות דמה. פגישות אמיתיות עורכים ב-Outlook.');

const existing = (id) => {
  const meeting = findMeeting(id);
  need(meeting, 'הפגישה לא נמצאה');
  return meeting;
};

function validate(input) {
  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const title = text(input.title);
  const description = text(input.description);
  const { date, start, end } = input;
  const people = Array.isArray(input.people) ? [...new Set(input.people)] : [];
  need(title && title.length <= 120, 'צריך נושא, עד 120 תווים');
  need(description.length <= 500, 'התיאור ארוך מדי (עד 500 תווים)');
  need(isDate(date), 'תאריך לא תקין');
  need(dayOfWeek(date) <= 4, 'אפשר לקבוע פגישה רק בימים ראשון–חמישי');
  need(TIME.test(start) && TIME.test(end), 'שעה לא תקינה');
  need(end > start, 'שעת הסיום צריכה להיות אחרי שעת ההתחלה');
  need(start < WORKDAY.end && end > WORKDAY.start, `הפגישה צריכה לחפוף ליום העבודה (${WORKDAY.start}–${WORKDAY.end})`);
  need(people.length && people.every((p) => team.some((x) => x.id === p)), 'צריך לבחור לפחות משתתף אחד מהרשימה');
  return { date, start, end, title, description, people };
}

export function createMeeting(input) {
  needMock();
  saveMeetingEdit(`m-${randomUUID()}`, { ...validate(input), type: 'meeting', created: true });
}

export function updateMeeting(id, input) {
  needMock();
  const { type, created } = existing(id);
  saveMeetingEdit(id, { ...validate(input), type, ...(created && { created }) });
}

// Of a recurring meeting, only the chosen occurrence is deleted.
export function deleteMeeting(id) {
  needMock();
  const { date, start, end, title, type, created } = existing(id);
  saveMeetingEdit(id, created ? null : { date, start, end, title, type, people: [], deleted: true });
}

export function resetMeeting(id) {
  needMock();
  need(findMeeting(id)?.edited, 'אין שינויים לשחזר');
  saveMeetingEdit(id, null);
}

// When a scheduled task runs, and what is kept of it. No API key is set, so a run always ends in an error.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { setMode } from '@server/core/data.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import {
  createSchedule,
  deleteSchedule,
  isDue,
  listSchedules,
  resultsOf,
  runSchedule,
  tick,
  updateSchedule,
  validate,
} from './scheduler.ts';

const SUNDAY = '2026-12-06';
const MONDAY = '2026-12-07';
const NEXT_SUNDAY = '2026-12-13';
const input = { kind: 'digest', days: [0], time: '08:00' };
const at = (time: string, date = SUNDAY) => ({ date, time });

beforeEach(() => {
  startClean();
  // Sunday 07:00 in Israel, an hour before the schedule.
  vi.useFakeTimers({ now: new Date(`${SUNDAY}T05:00:00Z`), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test('is due once on a chosen day, from its time on', () => {
  const schedule = { enabled: true, days: [0], time: '08:00' };
  expect(isDue(schedule, at('07:59'))).toBe(false);
  expect(isDue(schedule, at('08:00'))).toBe(true);
  expect(isDue(schedule, at('23:00'))).toBe(true);
  expect(isDue(schedule, at('08:00', MONDAY))).toBe(false);
  expect(isDue({ ...schedule, enabled: false }, at('08:00'))).toBe(false);
  expect(isDue({ ...schedule, lastRunDate: SUNDAY }, at('09:00'))).toBe(false);
  expect(isDue({ ...schedule, lastRunDate: SUNDAY }, at('09:00', NEXT_SUNDAY))).toBe(true);
});

test('wrong settings are refused', async () => {
  const refuse = (change: object, message: string) =>
    expectRefusal(() => validate({ ...input, ...change }), message);
  await refuse({ kind: 'toString' }, 'לא מוכר');
  await refuse({ kind: 'custom' }, 'מה להכין');
  await refuse({ days: [] }, 'יום אחד');
  await refuse({ days: [7] }, 'יום אחד');
  await refuse({ time: '24:00' }, 'שעה');
  await refuse({ kind: 'daily', teamId: 'zz' }, 'צוות');
});

test('the days are kept once each and in order', () => {
  expect(validate({ ...input, days: [3, '1', 3] }).days).toEqual([1, 3]);
});

test('runs once a day, and a failed run is not tried again', async () => {
  const id = createSchedule(input);
  await tick(at('07:30'));
  expect(resultsOf(id)).toHaveLength(0);
  await tick(at('08:00'));
  await tick(at('08:01'));
  expect(resultsOf(id)).toMatchObject([{ ok: false, error: expect.stringContaining('ANTHROPIC') }]);
  await tick(at('08:00', NEXT_SUNDAY));
  expect(resultsOf(id)).toHaveLength(2);
});

test('a time that already passed today waits for the next chosen day', async () => {
  const id = createSchedule({ ...input, time: '06:00' });
  await tick(at('07:01'));
  expect(resultsOf(id)).toHaveLength(0);
  await tick(at('07:01', NEXT_SUNDAY));
  expect(resultsOf(id)).toHaveLength(1);
});

test('turning a schedule off and on keeps its settings', () => {
  const id = createSchedule(input);
  const only = () => listSchedules().schedules[0];
  updateSchedule(id, { enabled: false });
  expect(only()).toMatchObject({ enabled: false, time: '08:00', days: [0] });
  updateSchedule(id, { enabled: true });
  expect(only()).toMatchObject({ enabled: true, time: '08:00', days: [0] });
});

test('a schedule made on mock data does not run on real data', async () => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'test');
  const id = createSchedule(input);
  setMode('live');
  const { ok, error } = await runSchedule(id);
  expect(ok).toBe(false);
  expect(error).toContain('נתוני דמה');
});

test('at most 10 schedules, and a deleted one is gone', async () => {
  const ids = Array.from({ length: 10 }, () => createSchedule(input));
  await expectRefusal(() => createSchedule(input), 'עד 10');
  deleteSchedule(ids[0]);
  expect(listSchedules().schedules).toHaveLength(9);
  await expectRefusal(() => resultsOf(ids[0]), 'לא נמצא', 404);
});

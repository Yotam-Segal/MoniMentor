// The org rules, on the mock org: d0 leads l1 (s1–s4) and y1 (s5, n1–n3); c1–c8 are outside it.
import { beforeEach, expect, test } from 'vitest';
import { reload, team } from '@server/core/data.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import { createTeam, placePerson, pool, removePerson, renameTeam } from './orgEdit.ts';

const person = (id: string) => team.find((p) => p.id === id);
const managerOf = (id: string) => person(id)?.managerId;
const poolIds = () => pool().map((p) => p.id);

beforeEach(startClean);

test('someone from the pool joins under a manager, also after a restart', () => {
  expect(poolIds()).toContain('c1');
  placePerson('c1', 'l1');
  reload();
  expect(managerOf('c1')).toBe('l1');
  expect(poolIds()).not.toContain('c1');
});

test('nobody is placed under themselves or under their own team', async () => {
  await expectRefusal(() => placePerson('l1', 'l1'), 'תחת עצמו');
  await expectRefusal(() => placePerson('l1', 's1'), 'תחת עצמו');
  await expectRefusal(() => placePerson('d0', 'l1'), 'ראש הארגון');
  await expectRefusal(() => placePerson('s1', 'c1'), 'לא נמצא בארגון');
  await expectRefusal(() => placePerson('zz', 'l1'), 'לא קיים');
});

test('removing a manager moves their reports one level up', () => {
  removePerson('l1');
  expect(['s1', 's2', 's3', 's4'].map(managerOf)).toEqual(['d0', 'd0', 'd0', 'd0']);
  expect(poolIds()).toContain('l1');
});

test('the head of the org and people outside it cannot be removed', async () => {
  await expectRefusal(() => removePerson('d0'), 'ראש הארגון');
  await expectRefusal(() => removePerson('c1'), 'לא נמצא בארגון');
});

test('an empty team name goes back to the default', () => {
  renameTeam('l1', '  מוצר  ');
  expect(person('l1')?.teamName).toBe('מוצר');
  renameTeam('l1', '  ');
  expect(person('l1')?.teamName).toBeNull();
});

test('a new team gets its lead, its members and its name', () => {
  createTeam({ name: 'מחקר', leadId: 'c1', parentId: 'd0', memberIds: ['c2', 's1', 's1'] });
  expect(['c1', 'c2', 's1'].map(managerOf)).toEqual(['d0', 'c1', 'c1']);
  expect(person('c1')?.teamName).toBe('מחקר');
});

test('a refused team changes nothing', async () => {
  const before = team.map((p) => [p.id, p.managerId]);
  const refuse = (change: object, message: string) =>
    expectRefusal(
      () =>
        createTeam({ name: 'מחקר', leadId: 'c1', parentId: 's1', memberIds: ['c2'], ...change }),
      message
    );
  await refuse({ name: ' ' }, 'חסר שם');
  await refuse({ memberIds: [] }, 'לפחות חבר צוות אחד');
  await refuse({ memberIds: ['c1'] }, 'גם חבר בו');
  await refuse({ memberIds: ['c2', 'd0'] }, 'ראש הארגון');
  await refuse({ memberIds: ['c2', 'zz'] }, 'לא קיים');
  // l1 manages s1, so they would be above the new team and in it.
  await refuse({ memberIds: ['c2', 'l1'] }, 'מעל ראש הצוות');
  expect(team.map((p) => [p.id, p.managerId])).toEqual(before);
});

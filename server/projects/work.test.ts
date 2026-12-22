// Creating and editing sprints and tasks in the mock data. "Today" there is 2026-12-02.
import { beforeEach, expect, test } from 'vitest';
import { jira, projects, reload, setMode } from '@server/core/data.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import { createPlan, createProject, createTask, deleteTask, updateTask } from './work.ts';

const sprint = { name: 'פיילוט', ownerId: 'l1', start: '2026-12-06', target: '2026-12-20' };
const task = { title: 'מסמך', assignee: 's1', type: 'Task', sprint: 'Backlog', points: 3 };
const found = (key: string) => jira.tickets.find((t) => t.key === key);
const newTask = (): string => createTask({ ...task, project: 'mvp' }).key;

beforeEach(startClean);

test('a task is saved and is still there after a restart', () => {
  const key = newTask();
  reload();
  expect(found(key)).toMatchObject({ title: 'מסמך', status: 'To Do', project: 'mvp', points: 3 });
});

test('the key of a deleted task is never used again', () => {
  const first = newTask();
  deleteTask(first);
  expect(found(first)).toBeUndefined();
  expect(newTask()).not.toBe(first);
});

test('a task with a wrong value is refused', async () => {
  const refuse = (change: object, message: string) =>
    expectRefusal(() => createTask({ ...task, project: 'mvp', ...change }), message);
  await refuse({ title: '' }, 'צריך שם');
  await refuse({ project: 'zz' }, 'ספרינט לא נמצא');
  await refuse({ assignee: 'c1' }, 'אחראי');
  await refuse({ sprint: 'Sprint 14' }, 'איטרציה'); // already completed
  await refuse({ points: '' }, 'נקודות');
  await refuse({ points: 101 }, 'נקודות');
  await refuse({ due: '2026-02-30' }, 'תאריך');
  await expectRefusal(() => deleteTask('zz'), 'לא נמצאה', 404);
});

test('a task of a completed iteration can still be edited where it is', () => {
  updateTask('MM-101', { ...found('MM-101'), title: 'שם חדש' });
  expect(found('MM-101')).toMatchObject({ title: 'שם חדש', sprint: 'Sprint 14' });
});

test('closing a task dates it, and opening it again clears the date', () => {
  const key = newTask();
  updateTask(key, { ...task, status: 'Done' });
  expect(found(key)?.resolved).toBe('2026-12-02');
  updateTask(key, { ...task, status: 'In Progress' });
  expect(found(key)?.resolved).toBeUndefined();
});

test('the reason of a block goes away with the block, and other notes stay', () => {
  const key = newTask();
  const noteAfter = (status: string, note: string) => {
    updateTask(key, { ...task, status, note });
    return found(key)?.note;
  };
  expect(noteAfter('Blocked', 'ממתין לספק')).toBe('ממתין לספק');
  expect(noteAfter('In Progress', 'ממתין לספק')).toBeUndefined();
  expect(noteAfter('Done', 'הסתיים מוקדם')).toBe('הסתיים מוקדם');
});

test('a sprint needs an owner from the org and an end after its start', async () => {
  await expectRefusal(() => createProject({ ...sprint, ownerId: 'c1' }), 'אחראי');
  await expectRefusal(() => createProject({ ...sprint, target: sprint.start }), 'תאריך היעד');
  const { id } = createProject(sprint);
  expect(projects.find((p) => p.id === id)).toMatchObject({ name: 'פיילוט', phase: 'תכנון' });
});

test('a plan creates the sprint with all its tasks', () => {
  const { id, keys } = createPlan({ sprint, tasks: [task, { ...task, title: 'הדגמה' }] });
  expect(new Set(keys).size).toBe(2);
  expect(keys.map((key) => found(key)?.project)).toEqual([id, id]);
});

test('one wrong task refuses the whole plan, says which, and saves nothing', async () => {
  const before = [projects.length, jira.tickets.length];
  const tasks = [task, { ...task, title: '' }];
  await expectRefusal(() => createPlan({ sprint, tasks }), 'משימה 2: צריך שם');
  reload();
  expect([projects.length, jira.tickets.length]).toEqual(before);
});

test('real data is not edited here', async () => {
  setMode('live');
  await expectRefusal(() => createTask(task), 'רק בנתוני דמה');
});

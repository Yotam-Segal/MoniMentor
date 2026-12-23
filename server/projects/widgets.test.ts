// The graphs of a project of the user: the linked sprints' tasks, repositories' commits and Matomo sites' usage.
import { beforeEach, expect, test } from 'vitest';
import { git, jira, projects, usage } from '@server/core/data.ts';
import {
  createInitiative,
  initiativePage,
  updateInitiative,
} from '@server/initiatives/initiatives.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import {
  addWidgets,
  checkSpec,
  computeWidget,
  dashboard,
  initiativeScope,
  removeWidget,
  showWidget,
} from './widgets.ts';

beforeEach(startClean);

const sprintId = projects[0].id;
const tasksOfSprint = () => jira.tickets.filter((t) => t.project === sprintId);
let created = 0;
const newProject = (links: object = {}) => {
  const { initiative } = createInitiative({ name: `פרויקט בדיקה ${++created}` });
  updateInitiative(initiative.id, links);
  return initiativeScope(initiative.id);
};
const statusSpec = (scope: string) =>
  checkSpec(scope, {
    title: 'סטטוס',
    chart: 'donut',
    source: 'tasks',
    measure: 'count',
    group_by: 'status',
    split_by: 'none',
    interval: 'week',
    date_field: 'created',
    overdue: 'any',
    last_days: 0,
  });

test('a project without links starts with graphs and no data', () => {
  const scope = newProject();
  const board = dashboard(scope);
  expect(board.builtins.map((b) => b.id)).toEqual([
    'burndown',
    'status',
    'sprints',
    'people',
    'commits',
  ]);
  expect(computeWidget(scope, statusSpec(scope)).groups).toEqual([]);
});

test('the graphs of a project count only the tasks of its linked sprints', () => {
  const scope = newProject({ sprints: [sprintId] });
  const total = computeWidget(scope, { ...statusSpec(scope), chart: 'bar' }).groups.reduce(
    (sum, g) => sum + g.value,
    0
  );
  expect(total).toBe(tasksOfSprint().length);
  const status = dashboard(scope).builtins.find((b) => b.id === 'status');
  expect(status.data.groups.length).toBeGreaterThan(0);
});

test('commits of a linked repository are counted, with or without a task', () => {
  const repo = git.commits.find((c) => c.repo)?.repo;
  const scope = newProject({ repos: [repo] });
  const commits = dashboard(scope).builtins.find((b) => b.id === 'commits');
  const points = commits.data.points.reduce((sum, p) => sum + p.value, 0);
  expect(points).toBe(git.commits.filter((c) => c.repo === repo).length);
});

test('a graph can be grouped by the sprints of the project, and only theirs', () => {
  const scope = newProject({ sprints: [sprintId] });
  const spec = checkSpec(scope, { ...statusSpec(scope), chart: 'bar', group_by: 'project' });
  const groups = computeWidget(scope, spec).groups;
  expect(groups.map((g) => g.key)).toEqual([sprintId]);
});

test('added graphs are kept per project and can be hidden and deleted', () => {
  const scope = newProject({ sprints: [sprintId] });
  const other = newProject({ sprints: [sprintId] });
  addWidgets(scope, 'בקשה', [statusSpec(scope)]);
  const [added] = dashboard(scope).widgets;
  expect(added).toMatchObject({ request: 'בקשה', visible: true });
  expect(dashboard(other).widgets).toEqual([]);
  showWidget(scope, 'status', false);
  expect(dashboard(scope).builtins.find((b) => b.id === 'status').visible).toBe(false);
  removeWidget(scope, added.id);
  expect(dashboard(scope).widgets).toEqual([]);
});

test('the graphs of a project that does not exist are refused', async () => {
  await expectRefusal(() => dashboard(initiativeScope('nope')), 'הפרויקט לא נמצא', 404);
});

const usageSpec = (scope: string, change: object) =>
  checkSpec(scope, {
    title: 'שימוש',
    chart: 'bar',
    source: 'pages',
    measure: 'pageviews',
    group_by: 'page',
    split_by: 'none',
    interval: 'day',
    overdue: 'any',
    last_days: 0,
    ...change,
  });
const rowsOfSite = usage.pages.filter((row) => row.site === '1');

test('linking a Matomo site adds the usage graphs, counting only that site', () => {
  const scope = newProject({ sites: ['1'] });
  const screens = dashboard(scope).builtins.find((b) => b.id === 'screens');
  const views = screens.data.groups.reduce((sum, g) => sum + g.value, 0);
  expect(views).toBe(rowsOfSite.reduce((sum, row) => sum + row.views, 0));
});

test('an average is weighted by the views, and can be narrowed to one screen', () => {
  const scope = newProject({ sites: ['1'] });
  const { page } = rowsOfSite[0];
  const mine = rowsOfSite.filter((row) => row.page === page);
  const spec = usageSpec(scope, {
    chart: 'stat',
    group_by: 'none',
    measure: 'page_seconds',
    items: page,
  });
  const seconds = mine.reduce((sum, row) => sum + row.seconds, 0);
  const views = mine.reduce((sum, row) => sum + row.views, 0);
  expect(computeWidget(scope, spec).value).toBeCloseTo(seconds / views, 1);
});

test('usage is refused without a linked site, and for what cannot be computed', async () => {
  const bare = newProject();
  await expect(async () => usageSpec(bare, {})).rejects.toThrow('no Matomo site');
  const scope = newProject({ sites: ['1'] });
  await expect(async () => usageSpec(scope, { status: 'Done' })).rejects.toThrow('filtered');
  await expect(async () =>
    usageSpec(scope, {
      chart: 'donut',
      source: 'visits',
      measure: 'daily_visitors',
      group_by: 'date',
    })
  ).rejects.toThrow('donut');
});

test('the week in the project screen: unique visitors as Matomo counted them, the rest against the same days', () => {
  const { initiative } = createInitiative({ name: 'שימוש השבוע' });
  expect(initiative.sites).toEqual([]);
  expect(initiativePage(initiative.id).usage).toBeNull();

  const summary = updateInitiative(initiative.id, { sites: ['1'] }).usage;
  // "Today" is Wednesday 2026-12-02.
  expect(summary.from).toBe('2026-11-29');
  expect(summary.visitors).toBe(
    usage.weeks.find((row) => row.site === '1' && row.week === '2026-11-29').visitors
  );
  const visits = (from: string, to: string) =>
    usage.visits
      .filter((row) => row.site === '1' && row.date >= from && row.date <= to)
      .reduce((sum, row) => sum + row.visits, 0);
  expect(summary.visits).toBe(visits('2026-11-29', '2026-12-02'));
  expect(summary.visitsBefore).toBe(visits('2026-11-22', '2026-11-25'));
});

test('a linked project leads with its weekly unique visitors, as Matomo counted them', () => {
  const scope = newProject({ sites: ['1'] });
  const [week, first] = dashboard(scope).builtins;
  expect([week.id, first.id]).toEqual(['week', 'visitors']);
  expect(first.data.groups.map((g) => [g.key, g.value])).toEqual(
    usage.weeks.filter((row) => row.site === '1').map((row) => [row.week, row.visitors])
  );
});

test('every graph a project starts with can be hidden', () => {
  const scope = newProject({ sites: ['1'] });
  for (const { id } of dashboard(scope).builtins) showWidget(scope, id, false);
  expect(dashboard(scope).builtins.filter((b) => b.visible)).toEqual([]);
});

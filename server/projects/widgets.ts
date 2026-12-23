// The graphs of a screen (a project, or the manager's home screen): which are shown, and the ones added in words.
// A custom graph is saved as a definition (never as numbers or code) and computed from the current data.
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { need } from '@server/core/errors.ts';
import { writeFileSafe } from '@server/core/files.ts';
import {
  MODE,
  REPORT_DATE,
  team,
  jira,
  git,
  projects,
  name,
  orgMembers,
} from '@server/core/data.ts';
import { loadInitiatives, linksOf } from '@server/initiatives/store.ts';
import { day, addDays, weekOf } from '@server/projects/dates.ts';
import { checkUsageSpec, computeUsage, isUsage } from '@server/projects/usage.ts';
import type { ChartData, ChartSpec, Commit, Ticket } from '@shared/types.ts';

// A commit seen from a screen: it also knows the project of its ticket.
type ScopedCommit = Commit & { project?: string };
type Item = Ticket | ScopedCommit;
const isTicket = (x: Item): x is Ticket => 'key' in x;

export const BUILTINS = [
  { id: 'burnup', title: 'התקדמות לאורך זמן (Burn-up)' },
  { id: 'status', title: 'התפלגות לפי סטטוס' },
  { id: 'people', title: 'האנשים בספרינט' },
  { id: 'risks', title: 'סיכונים וחסמים' },
];
const HOME_BUILTINS = [
  { id: 'ready', title: 'מוכן בשבילך' },
  { id: 'attention', title: 'דורש קשב עכשיו' },
  { id: 'schedule', title: 'בלו"ז קרוב' },
  { id: 'tasks', title: 'משימות פתוחות' },
  { id: 'team', title: 'הצוות' },
  { id: 'git', title: 'פעילות אחרונה ב-Git' },
];
// The scope of the home screen: everything of the signed-in manager and the people under them. The scope of a
// project of the user ("initiative") is everything of its linked sprints and repositories. Any other scope is a
// sprint id.
export const HOME = '@home';
const INITIATIVE_PREFIX = '@initiative:';
export const initiativeScope = (id: string): string => INITIATIVE_PREFIX + id;
const isHome = (scope) => scope === HOME;
const initiativeIdOf = (scope: string): string | null =>
  scope.startsWith(INITIATIVE_PREFIX) ? scope.slice(INITIATIVE_PREFIX.length) : null;
// These screens hold several sprints, so a graph there can also be grouped and filtered by sprint (the "project").
const spansSprints = (scope) => isHome(scope) || initiativeIdOf(scope) !== null;

// The graphs a project shows before the user adds any: each is a definition, computed like an added one.
const INITIATIVE_BUILTINS: { id: string; input: Record<string, unknown> }[] = [
  {
    id: 'burndown',
    input: {
      title: 'נקודות שנותרו לאורך זמן (Burn-down)',
      chart: 'line',
      measure: 'remaining_points',
      group_by: 'created',
    },
  },
  {
    id: 'status',
    input: {
      title: 'התפלגות המשימות לפי סטטוס',
      chart: 'donut',
      measure: 'count',
      group_by: 'status',
    },
  },
  {
    id: 'sprints',
    input: {
      title: 'משימות בכל ספרינט, לפי סטטוס',
      chart: 'bar',
      measure: 'count',
      group_by: 'project',
      split_by: 'status',
    },
  },
  {
    id: 'people',
    input: {
      title: 'נקודות פתוחות לכל עובד',
      chart: 'bar',
      measure: 'points',
      group_by: 'assignee',
      status: 'To Do,In Progress,In Review,Blocked',
    },
  },
  {
    id: 'commits',
    input: {
      title: 'פעילות קוד לאורך זמן (קומיטים)',
      chart: 'line',
      source: 'commits',
      measure: 'count',
      group_by: 'date',
    },
  },
];
// Shown once a Matomo site is linked to the project.
const USAGE_BUILTINS: typeof INITIATIVE_BUILTINS = [
  {
    id: 'visitors',
    input: {
      title: 'משתמשים ייחודיים בכל שבוע (השבוע הנוכחי חלקי)',
      chart: 'bar',
      source: 'visits',
      measure: 'unique_visitors',
      group_by: 'date',
    },
  },
  {
    id: 'visits',
    input: {
      title: 'ביקורים במערכת לפי יום',
      chart: 'line',
      source: 'visits',
      measure: 'visits',
      group_by: 'date',
      interval: 'day',
    },
  },
  {
    id: 'screens',
    input: {
      title: 'צפיות לפי מסך',
      chart: 'bar',
      source: 'pages',
      measure: 'pageviews',
      group_by: 'page',
    },
  },
  {
    id: 'events',
    input: {
      title: 'פעולות של משתמשים',
      chart: 'bar',
      source: 'events',
      measure: 'events',
      group_by: 'action',
    },
  },
];
const builtinsOf = (scope) => {
  if (isHome(scope)) return HOME_BUILTINS;
  if (!initiativeIdOf(scope)) return BUILTINS;
  return initiativeOf(scope)?.siteIds.length
    ? // The unique visitors lead the screen; the other usage graphs follow the development ones.
      [
        { id: 'week', title: 'שימוש במערכת השבוע' },
        USAGE_BUILTINS[0],
        ...INITIATIVE_BUILTINS,
        ...USAGE_BUILTINS.slice(1),
      ]
    : INITIATIVE_BUILTINS;
};
const NO_PROJECT = 'none';
const projectName = (id) => projects.find((p) => p.id === id)?.name ?? 'ללא ספרינט';
const MAX_WIDGETS = 20;

export const STATUSES = ['To Do', 'In Progress', 'In Review', 'Blocked', 'Done'];
const STATUS_HE = {
  Done: 'הושלם',
  'In Review': 'בסקירה',
  'In Progress': 'בעבודה',
  Blocked: 'חסום',
  'To Do': 'לביצוע',
};

const ADDITIVE = ['count', 'points', 'additions', 'deletions', 'lines_changed', 'files'];
export const SOURCES = {
  tasks: {
    measures: ['count', 'points', 'avg_days_to_close', 'remaining_points', 'remaining_count'],
    groups: ['none', 'status', 'assignee', 'type', 'sprint', 'created', 'resolved', 'due'],
    dates: ['created', 'resolved', 'due'],
  },
  commits: {
    measures: ['count', 'additions', 'deletions', 'lines_changed', 'files'],
    groups: ['none', 'author', 'ticket', 'date'],
    dates: ['date'],
  },
};
export const CHARTS = ['bar', 'donut', 'line', 'stat', 'list'];
export const SPLITS = ['none', 'status', 'assignee', 'type'];

const list = (v) =>
  String(v ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const orgIds = () => new Set(orgMembers().map((p) => p.id));

/** The project of the user behind an initiative scope, with what is linked to it; null for any other scope. */
export function initiativeOf(scope: string) {
  const id = initiativeIdOf(scope);
  const item = id && loadInitiatives().find((x) => x.id === id);
  if (!item) return null;
  const { sprints, repos, sites } = linksOf(item);
  return {
    name: item.name as string,
    description: (item.description ?? '') as string,
    sprintIds: sprints.filter((sprintId) => projects.some((p) => p.id === sprintId)) as string[],
    repos: repos as string[],
    siteIds: sites as string[],
  };
}

const tasksOf = (scope: string): Ticket[] => {
  const initiative = initiativeOf(scope);
  if (initiative) return jira.tickets.filter((t) => initiative.sprintIds.includes(t.project));
  if (!isHome(scope)) return jira.tickets.filter((t) => t.project === scope);
  const ids = orgIds();
  return jira.tickets
    .filter((t) => ids.has(t.assignee))
    .map((t) => ({ ...t, project: t.project || NO_PROJECT }));
};
const commitsOf = (scope: string): ScopedCommit[] => {
  const initiative = initiativeOf(scope);
  if (initiative) {
    const projectOf = new Map(tasksOf(scope).map((t) => [t.key, t.project]));
    return git.commits
      .filter((c) => projectOf.has(c.ticket) || initiative.repos.includes(c.repo))
      .map((c) => ({ ...c, project: projectOf.get(c.ticket) || NO_PROJECT }));
  }
  if (!isHome(scope)) {
    const keys = new Set(tasksOf(scope).map((t) => t.key));
    return git.commits.filter((c) => keys.has(c.ticket));
  }
  const ids = orgIds();
  const projectOf = new Map(jira.tickets.map((t) => [t.key, t.project]));
  return git.commits
    .filter((c) => ids.has(c.author))
    .map((c) => ({ ...c, project: projectOf.get(c.ticket) || NO_PROJECT }));
};

export const taskCount = (scope) => tasksOf(scope).length;

// The values a definition for this screen may refer to.
export function vocabulary(projectId) {
  const tasks = tasksOf(projectId);
  const unique = (values) => [...new Set(values.filter(Boolean))];
  return {
    people: unique([
      ...tasks.map((t) => t.assignee),
      ...commitsOf(projectId).map((c) => c.author),
    ]).map(name),
    types: unique(tasks.map((t) => t.type)),
    sprints: unique([...jira.sprints.map((s) => s.name), ...tasks.map((t) => t.sprint)]),
    projects: spansSprints(projectId)
      ? unique([...tasks, ...commitsOf(projectId)].map((x) => projectName(x.project)))
      : [],
  };
}

// Checks a definition and returns it in its saved form. The messages go back to the model.
export function checkSpec(projectId, input): ChartSpec {
  if (isUsage(input.source)) return checkUsageSpec(initiativeOf(projectId)?.siteIds ?? [], input);
  const title = String(input.title ?? '').trim();
  need(title && title.length <= 100, 'title is required, up to 100 characters');
  const {
    chart,
    source,
    measure,
    group_by: group,
    split_by: split,
    interval,
    date_field: dateField,
    overdue,
  } = input;
  need(CHARTS.includes(chart), `chart must be one of ${CHARTS}`);
  const src = SOURCES[source];
  need(src, 'source must be tasks or commits');
  need(src.measures.includes(measure), `measure for ${source} must be one of ${src.measures}`);
  const groups = spansSprints(projectId) ? [...src.groups, 'project'] : src.groups;
  const splits = spansSprints(projectId) ? [...SPLITS, 'project'] : SPLITS;
  need(groups.includes(group), `group_by for ${source} must be one of ${groups}`);
  need(splits.includes(split), `split_by must be one of ${splits}`);
  const byDate = src.dates.includes(group);
  const remaining = measure.startsWith('remaining');
  if (chart === 'line') need(byDate, `a line chart needs a date in group_by: ${src.dates}`);
  if (chart === 'bar') need(group !== 'none', 'a bar chart needs group_by');
  if (chart === 'donut')
    need(
      group !== 'none' && !byDate && ADDITIVE.includes(measure),
      'a donut needs a category in group_by and a count or sum measure'
    );
  if (chart === 'stat' || chart === 'list') need(group === 'none', `${chart} takes group_by none`);
  if (remaining)
    need(
      chart === 'line',
      'remaining_points and remaining_count are a burndown, only for a line chart'
    );
  if (split !== 'none')
    need(
      chart === 'bar' && source === 'tasks' && split !== group && ADDITIVE.includes(measure),
      'split_by works only on a tasks bar chart with count or points, and differs from group_by'
    );

  const vocab = vocabulary(projectId);
  const pick = (value, allowed, label) => {
    const chosen = list(value);
    const unknown = chosen.filter((x) => !allowed.includes(x));
    need(!unknown.length, `unknown ${label}: ${unknown}. Available: ${allowed.join(', ')}`);
    return chosen.join(',');
  };
  const status = pick(input.status, STATUSES, 'status');
  const type = pick(input.type, vocab.types, 'type');
  const sprint = pick(input.sprint, vocab.sprints, 'sprint');
  const assignee = pick(input.assignee, vocab.people, 'person');
  const project = spansSprints(projectId) ? pick(input.project, vocab.projects, 'project') : '';
  if (source === 'commits')
    need(
      !status && !type && !sprint && overdue === 'any',
      'commits can only be filtered by assignee (the author), project and last_days'
    );
  need(['any', 'yes', 'no'].includes(overdue), 'overdue must be any, yes or no');
  need(['day', 'week'].includes(interval), 'interval must be day or week');
  need(
    ['created', 'resolved', 'due'].includes(dateField),
    'date_field must be created, resolved or due'
  );
  const lastDays = Number(input.last_days);
  need(
    Number.isInteger(lastDays) && lastDays >= 0 && lastDays <= 730,
    'last_days must be 0 (no limit) to 730'
  );

  return {
    title,
    chart,
    source,
    measure,
    group_by: group,
    split_by: split,
    interval,
    date_field: dateField,
    cumulative: Boolean(input.cumulative) && chart === 'line' && ADDITIVE.includes(measure),
    status,
    type,
    sprint,
    assignee,
    overdue,
    last_days: lastDays,
    ...(project && { project }),
  };
}

const isOverdue = (t) => t.status !== 'Done' && Boolean(t.due) && t.due < REPORT_DATE;

function filtered(projectId: string, spec): Item[] {
  const from = spec.last_days ? addDays(REPORT_DATE, 1 - spec.last_days) : null;
  const inList = (value, wanted) => !wanted || list(wanted).includes(value);
  const inProject = (x) => !spec.project || inList(projectName(x.project), spec.project);
  // A line chart over dates narrows its axis instead of dropping items (a burndown needs the older ones).
  const cut = from && spec.chart !== 'line';
  if (spec.source === 'commits') {
    return commitsOf(projectId).filter(
      (c) => inProject(c) && inList(name(c.author), spec.assignee) && (!cut || c.date >= from)
    );
  }
  const field = SOURCES.tasks.dates.includes(spec.group_by) ? spec.group_by : spec.date_field;
  return tasksOf(projectId).filter(
    (t) =>
      inProject(t) &&
      inList(t.status, spec.status) &&
      inList(t.type, spec.type) &&
      inList(t.sprint, spec.sprint) &&
      inList(name(t.assignee), spec.assignee) &&
      (spec.overdue === 'any' || isOverdue(t) === (spec.overdue === 'yes')) &&
      (!cut || (t[field] && t[field] >= from && t[field] <= REPORT_DATE))
  );
}

function measureOf(items, measure) {
  if (measure === 'count') return items.length;
  if (measure === 'avg_days_to_close') {
    const closed = items.filter((t) => t.resolved);
    if (!closed.length) return null;
    return (
      Math.round(
        (closed.reduce((s, t) => s + (day(t.resolved) - day(t.created)) / 86400000, 0) /
          closed.length) *
          10
      ) / 10
    );
  }
  const value = {
    points: (t) => t.points,
    additions: (c) => c.additions,
    deletions: (c) => c.deletions,
    lines_changed: (c) => c.additions + c.deletions,
    files: (c) => c.files,
  }[measure];
  return Math.round(items.reduce((s, x) => s + (value(x) || 0), 0) * 100) / 100;
}

const keyOf = (item, group) => {
  if (group === 'assignee') return item.assignee;
  if (group === 'author') return item.author;
  return item[group];
};

// Label, link and colour of a category. The colour belongs to the entity, so filtering never repaints it.
function category(projectId, group, key) {
  if (group === 'status') return { key, label: STATUS_HE[key] ?? key, status: key };
  if (group === 'ticket') return { key, label: key, href: `#/task/${key}` };
  if (group === 'project') {
    const slot = projects.findIndex((p) => p.id === key);
    return slot === -1
      ? { key, label: projectName(key), other: true }
      : { key, label: projectName(key), href: `#/project/${key}`, slot };
  }
  const all = [...tasksOf(projectId), ...(group === 'author' ? commitsOf(projectId) : [])];
  const order =
    group === 'assignee' || group === 'author'
      ? team
          .map((p) => p.id)
          .filter((id) => all.some((x) => (isTicket(x) ? x.assignee : x.author) === id))
      : group === 'sprint'
        ? jira.sprints.map((s) => s.name)
        : [...new Set(all.map((x) => x[group]))].sort();
  const slot = Math.max(0, order.indexOf(key));
  if (group === 'assignee' || group === 'author')
    return { key, label: name(key), href: `#/person/${key}`, slot };
  return { key, label: key ?? '—', slot };
}

// There are only eight colours: a slice whose own slot is beyond them borrows one that no other slice uses.
function recolour(slices) {
  const used = new Set(slices.map((s) => s.slot));
  const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => !used.has(i));
  return slices.map((s) => (s.slot >= 8 && free.length ? { ...s, slot: free.shift() } : s));
}

function grouped(projectId, spec, items) {
  const keys = [...new Set(items.map((x) => keyOf(x, spec.group_by)))].filter(Boolean);
  const dated = SOURCES[spec.source].dates.includes(spec.group_by);
  const bucket = (d) => (spec.interval === 'week' ? weekOf(d) : d);
  const buckets = dated ? [...new Set(keys.map(bucket))].sort() : keys;
  let groups = buckets.map((key) => {
    const mine = items.filter((x) =>
      dated ? x[spec.group_by] && bucket(x[spec.group_by]) === key : keyOf(x, spec.group_by) === key
    );
    const info = dated ? { key, label: key, date: true } : category(projectId, spec.group_by, key);
    const parts =
      spec.split_by === 'none'
        ? []
        : [...new Set(mine.map((x) => keyOf(x, spec.split_by)))].map((k) => ({
            ...category(projectId, spec.split_by, k),
            value: measureOf(
              mine.filter((x) => keyOf(x, spec.split_by) === k),
              spec.measure
            ),
          }));
    return { ...info, value: measureOf(mine, spec.measure), parts };
  });
  if (spec.group_by === 'status')
    groups.sort((a, b) => STATUSES.indexOf(a.key) - STATUSES.indexOf(b.key));
  else if (!dated) groups.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  if (spec.chart === 'donut') {
    groups = groups.filter((g) => g.value > 0);
    if (groups.length > 7) {
      const rest = groups.slice(6);
      groups = [
        ...groups.slice(0, 6),
        {
          key: 'other',
          label: 'אחר',
          other: true,
          value: rest.reduce((s, g) => s + g.value, 0),
          parts: [],
        },
      ];
    }
    groups = recolour(groups);
  }
  return groups.slice(0, 40);
}

function series(projectId, spec, items) {
  const field = spec.group_by;
  const project = projects.find((p) => p.id === projectId);
  const remaining = spec.measure.startsWith('remaining');
  const dates = items
    .map((x) => x[remaining ? 'created' : field])
    .filter(Boolean)
    .sort();
  if (!dates.length) return [];
  // Due dates run into the future; everything else has happened by today.
  const end = !remaining && field === 'due' ? dates.at(-1) : REPORT_DATE;
  let start = spec.last_days
    ? addDays(REPORT_DATE, 1 - spec.last_days)
    : [project?.start, dates[0]].filter(Boolean).sort()[0];
  if (start > end) start = dates[0] < end ? dates[0] : end;
  const weekly = spec.interval === 'week' || day(end) - day(start) > 120 * 86400000;
  const points = [];
  let total = 0;
  for (
    let from = weekly ? weekOf(start) : start;
    from <= end && points.length < 160;
    from = addDays(from, weekly ? 7 : 1)
  ) {
    const to = weekly ? addDays(from, 6) : from;
    let value;
    if (remaining) {
      const open = items.filter((t) => t.created <= to && !(t.resolved && t.resolved <= to));
      value = measureOf(open, spec.measure === 'remaining_points' ? 'points' : 'count');
    } else {
      value = measureOf(
        items.filter((x) => x[field] >= (from < start ? start : from) && x[field] <= to),
        spec.measure
      );
      if (spec.cumulative) value = total = Math.round((total + value) * 100) / 100;
    }
    points.push({ date: from, value });
  }
  return points;
}

export function computeWidget(projectId, spec): ChartData {
  if (isUsage(spec.source)) return computeUsage(initiativeOf(projectId)?.siteIds ?? [], spec);
  const items = filtered(projectId, spec);
  if (spec.chart === 'stat') return { value: measureOf(items, spec.measure), count: items.length };
  if (spec.chart === 'line')
    return { points: series(projectId, spec, items), weekly: spec.interval === 'week' };
  if (spec.chart === 'list') {
    const rows =
      spec.source === 'tasks'
        ? items
            .filter(isTicket)
            .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
            .map((t) => ({
              key: t.key,
              title: t.title,
              who: name(t.assignee),
              status: t.status,
              points: t.points,
              due: t.due ?? null,
            }))
        : items
            .filter((x): x is ScopedCommit => !isTicket(x))
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((c) => ({
              key: c.ticket,
              title: c.message,
              who: name(c.author),
              date: c.date,
              hash: c.hash,
            }));
    return { rows: rows.slice(0, 30), count: rows.length };
  }
  return { groups: grouped(projectId, spec, items) };
}

// Saved per data mode: mock and real projects are different things.
const file = () =>
  process.env.DASHBOARD_FILE ||
  fileURLToPath(new URL('../data/dashboards.local.json', import.meta.url));
const readAll = () => (existsSync(file()) ? JSON.parse(readFileSync(file(), 'utf8')) : {});
const idOf = (projectId) => `${MODE}:${projectId}`;
/** Fails when the screen behind the scope does not exist. */
export const needScope = (scope: string): void => {
  if (initiativeIdOf(scope)) return void need(initiativeOf(scope), 'הפרויקט לא נמצא', 404);
  need(isHome(scope) || projects.some((p) => p.id === scope), 'ספרינט לא נמצא', 404);
};

function change(projectId, fn) {
  needScope(projectId);
  const all = readAll();
  const board = { hidden: [], widgets: [], ...all[idOf(projectId)] };
  fn(board);
  all[idOf(projectId)] = board;
  writeFileSafe(file(), JSON.stringify(all, null, 2));
}

function initiativeBuiltin(scope: string, input: Record<string, unknown>) {
  const spec: ChartSpec = checkSpec(scope, {
    source: 'tasks',
    split_by: 'none',
    interval: 'week',
    date_field: 'created',
    overdue: 'any',
    last_days: 0,
    ...input,
  });
  return { spec, data: computeWidget(scope, spec) };
}

export function dashboard(projectId) {
  needScope(projectId);
  const board = { hidden: [], widgets: [], ...readAll()[idOf(projectId)] };
  const visible = (id) => !board.hidden.includes(id);
  return {
    today: REPORT_DATE,
    builtins: builtinsOf(projectId).map((b) => {
      // A project's own graphs are definitions too: they carry their data, the other screens draw theirs by id.
      const shown = 'input' in b ? initiativeBuiltin(projectId, b.input) : null;
      return {
        id: b.id,
        title: shown?.spec.title ?? (b as { title: string }).title,
        visible: visible(b.id),
        ...shown,
      };
    }),
    widgets: board.widgets.map((w) => ({
      ...w,
      visible: visible(w.id),
      data: computeWidget(projectId, w.spec),
    })),
  };
}

/** Whether the user left a graph or card on the screen. */
export const isShown = (scope: string, id: string): boolean =>
  !readAll()[idOf(scope)]?.hidden.includes(id);

export const widgetCount = (projectId) => readAll()[idOf(projectId)]?.widgets.length ?? 0;

export function addWidgets(projectId, request, specs) {
  change(projectId, (board) => {
    need(
      board.widgets.length + specs.length <= MAX_WIDGETS,
      `אפשר לשמור עד ${MAX_WIDGETS} גרפים במסך`
    );
    board.widgets.push(
      ...specs.map((spec) => ({ id: `w-${randomUUID().slice(0, 8)}`, request, spec }))
    );
  });
}

const needWidget = (scope, board, id) =>
  need(
    builtinsOf(scope).some((b) => b.id === id) || board.widgets.some((w) => w.id === id),
    'הגרף לא נמצא'
  );

export function showWidget(projectId, id, visible) {
  change(projectId, (board) => {
    needWidget(projectId, board, id);
    board.hidden = board.hidden.filter((x) => x !== id);
    if (!visible) board.hidden.push(id);
  });
}

export function removeWidget(projectId, id) {
  change(projectId, (board) => {
    need(
      board.widgets.some((w) => w.id === id),
      'הגרף לא נמצא'
    );
    board.widgets = board.widgets.filter((w) => w.id !== id);
    board.hidden = board.hidden.filter((x) => x !== id);
  });
}

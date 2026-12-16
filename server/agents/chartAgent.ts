// Turns a sentence into a graph definition. The model never sees or writes numbers: it only picks what to
// show, and the server computes it (widgets.ts).
import { runTools } from '@server/core/llm.ts';
import { REPORT_DATE, ME_ID, projects, name } from '@server/core/data.ts';
import {
  HOME,
  CHARTS,
  SOURCES,
  SPLITS,
  STATUSES,
  vocabulary,
  checkSpec,
  addWidgets,
  widgetCount,
  taskCount,
  WidgetError,
} from '@server/projects/widgets.ts';
import { worldContext } from '@server/worlds/worlds.ts';

const MAX_PER_REQUEST = 3;
const unique = (values) => [...new Set(values)];
const choice = (values, description) => ({ type: 'string', enum: values, description });
const field = (description) => ({ type: 'string', description });

const properties = {
  title: field('Short title in Hebrew'),
  chart: choice(
    CHARTS,
    'bar: compare categories. donut: share of a whole, few categories. line: change over time. stat: one number. list: the matching items themselves'
  ),
  source: choice(Object.keys(SOURCES), 'tasks (Jira) or commits (Git)'),
  measure: choice(
    unique(Object.values(SOURCES).flatMap((s) => s.measures)),
    'What is measured. remaining_* is a burndown. For a list use count'
  ),
  group_by: choice(
    unique(Object.values(SOURCES).flatMap((s) => s.groups)),
    'Category or date axis; none for stat and list'
  ),
  split_by: choice(SPLITS, 'Second dimension, stacked inside each bar; none otherwise'),
  interval: choice(['day', 'week'], 'Size of a date step'),
  cumulative: { type: 'boolean', description: 'Running total on a line chart' },
  status: field(`Filter, comma separated, empty for all: ${STATUSES.join(', ')}`),
  type: field('Filter by task type, comma separated, empty for all'),
  sprint: field('Filter by sprint name, comma separated, empty for all'),
  assignee: field(
    'Filter by person (assignee or commit author), full names comma separated, empty for all'
  ),
  overdue: choice(['any', 'yes', 'no'], 'Overdue means open and past its due date'),
  last_days: { type: 'integer', description: 'Only the last N days up to today; 0 for no limit' },
  date_field: choice(
    ['created', 'resolved', 'due'],
    'Which task date last_days refers to when group_by is not a date. "Closed this week" is resolved'
  ),
};

// The home screen spans projects, so there a graph can also be grouped and filtered by project.
const homeProperties = {
  ...properties,
  group_by: { ...properties.group_by, enum: [...properties.group_by.enum, 'project'] },
  split_by: { ...properties.split_by, enum: [...SPLITS, 'project'] },
  project: field('Filter by project, full project names comma separated, empty for all'),
};

const toolFor = (props) => ({
  name: 'create_chart',
  description: 'Save one graph to the screen.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: Object.keys(props),
    properties: props,
  },
});

function systemPrompt(scope, project) {
  const v = vocabulary(scope);
  const screen = project
    ? 'the screen of one software project'
    : 'the home screen of a development manager';
  const about = project
    ? `Project: ${project.name} (${project.start} to ${project.target}). Today: ${REPORT_DATE}.`
    : `The data is all tasks and commits of the user, ${name(ME_ID)}, and of everyone who reports to them, across projects. "My tasks" means assignee = the user; "my team" or "my people" means no assignee filter. Today: ${REPORT_DATE}.
Projects: ${v.projects.join(', ') || 'none'}`;
  return `You add graphs to ${screen}, from a request written in Hebrew.
Call create_chart once for each graph asked for (at most ${MAX_PER_REQUEST}). Pick the chart type that answers the request best, unless the user named one.
If the data below cannot express the request, do not call the tool and do not substitute something else: say briefly in Hebrew what is missing and suggest what can be shown instead.

${about}
Tasks have: status, assignee, type, sprint, ${project ? '' : 'project, '}points, created date, resolved date, due date.
Commits (linked to the project's tasks) have: author, date, task, files, additions, deletions.
There is no data about ${project ? 'hours, money, bugs outside these tasks, or other projects' : 'meetings, calendars, hours, money, or anything outside these tasks and commits'}.
People: ${v.people.join(', ') || 'none'}
Task types: ${v.types.join(', ') || 'none'}
Sprints: ${v.sprints.join(', ') || 'none'}`;
}

const CHART_HE = { bar: 'עמודות', donut: 'דונאט', line: 'קו', stat: 'מספר', list: 'רשימה' };

// `report` is told about every step as it happens, so the screen shows real progress.
export async function createCharts(projectId, text, report: (step: string) => void = () => {}) {
  const project = projects.find((p) => p.id === projectId);
  if (!project && projectId !== HOME) throw new WidgetError('ספרינט לא נמצא');
  const request = typeof text === 'string' ? text.trim() : '';
  if (!request || request.length > 300) throw new WidgetError('כתבו במשפט מה להציג (עד 300 תווים)');
  widgetCount(projectId); // fails early when the saved file is unreadable, before paying for a model call

  report(`נאספו הנתונים (${taskCount(projectId)} משימות)`);
  report('המודל קורא את הבקשה ובוחר איך להציג אותה');
  const specs = [];
  const answer = await runTools({
    system: systemPrompt(projectId, project) + worldContext(project ? [project.id] : null),
    tools: [toolFor(project ? properties : homeProperties)],
    messages: [{ role: 'user', content: request }],
    execute: (_name, input) => {
      if (specs.length >= MAX_PER_REQUEST)
        throw new Error(`No more than ${MAX_PER_REQUEST} graphs per request`);
      let spec;
      try {
        spec = checkSpec(projectId, input);
      } catch (err) {
        report('ההגדרה שהמודל הציע לא תקינה, הוא מתקן אותה');
        throw err;
      }
      specs.push(spec);
      report(`נבחר גרף ${CHART_HE[spec.chart]}: „${spec.title}”. ההגדרה נבדקה`);
      report('המודל מסיים את התשובה');
      return 'Saved.';
    },
  });
  if (!specs.length) throw new WidgetError(answer || 'לא הצלחתי לבנות גרף מהבקשה. נסו לנסח אחרת.');
  report('מחשב את הנתונים ושומר בתצוגה');
  addWidgets(projectId, request, specs);
}

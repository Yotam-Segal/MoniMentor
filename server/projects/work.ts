import { randomUUID } from 'node:crypto';
import {
  MODE,
  REPORT_DATE,
  jira,
  projects,
  orgMembers,
  name,
  saveWorkItem,
  saveTaskEdit,
  readWork,
} from '@server/core/data.ts';
import { isDate } from '@server/people/meetings.ts';
import type { Ticket } from '@shared/types.ts';

// Creating projects and tasks in the mock data. Real ones live in Jira (see connectors/jiraWrite.ts).
export class WorkError extends Error {}
const need = (cond, message) => {
  if (!cond) throw new WorkError(message);
};
const needMock = () => need(MODE === 'mock', 'אפשר ליצור כאן רק בנתוני דמה');

const TYPES = ['Story', 'Task', 'Bug'];
const STATUSES = ['To Do', 'In Progress', 'In Review', 'Blocked', 'Done'];
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const member = (id) => orgMembers().some((p) => p.id === id);
const openSprints = () => [
  ...jira.sprints
    .filter((s) => s.state !== 'completed')
    .sort((a, b) => Number(b.state === 'active') - Number(a.state === 'active'))
    .map((s) => s.name),
  'Backlog',
];

export const workOptions = () => ({
  editable: MODE === 'mock',
  today: REPORT_DATE,
  people: orgMembers().map((p) => ({ id: p.id, fullName: p.fullName })),
  // The active sprint comes first: it is the default.
  sprints: openSprints(),
});

function titled(value, description) {
  const title = text(value);
  need(title && title.length <= 120, 'צריך שם, עד 120 תווים');
  need(text(description).length <= 2000, 'התיאור ארוך מדי (עד 2000 תווים)');
  return title;
}

function projectFields(input) {
  const name = titled(input.name, input.description);
  const { ownerId, start, target } = input;
  need(member(ownerId), 'צריך לבחור אחראי');
  need(isDate(start) && isDate(target), 'צריך תאריך התחלה ותאריך יעד');
  need(target > start, 'תאריך היעד צריך להיות אחרי תאריך ההתחלה');
  const phase = text(input.phase) || 'תכנון';
  need(phase.length <= 40, 'שם השלב ארוך מדי');
  return { name, description: text(input.description), ownerId, start, target, phase };
}

const saveProject = (fields) => {
  const id = `p-${randomUUID().slice(0, 8)}`;
  saveWorkItem('projects', { id, ...fields, created: true });
  return id;
};

export function createProject(input) {
  needMock();
  return { id: saveProject(projectFields(input)) };
}

// The checked fields of a task. `current` keeps its own assignee, type and sprint valid while editing.
function taskFields(input, current?: Pick<Ticket, 'assignee' | 'type' | 'sprint'>) {
  const title = titled(input.title, input.description);
  const { assignee, type, sprint } = input;
  const due = input.due || undefined;
  const points = Number(input.points);
  need(member(assignee) || (current && assignee === current.assignee), 'צריך לבחור אחראי');
  need(TYPES.includes(type) || (current && type === current.type), 'סוג משימה לא תקין');
  need(
    openSprints().includes(sprint) || (current && sprint === current.sprint),
    'איטרציה לא תקינה'
  );
  need(
    input.points !== '' && Number.isFinite(points) && points >= 0 && points <= 100,
    'נקודות: מספר בין 0 ל-100'
  );
  need(!due || isDate(due), 'תאריך לא תקין');
  return { title, assignee, type, points, sprint, due, description: text(input.description) };
}

const nextKey = () => {
  const work = readWork();
  const keys = [...jira.tickets, ...work.tickets].map((t) => t.key).concat(Object.keys(work.edits));
  return `${jira.project}-${Math.max(100, ...keys.map((k) => Number(k.split('-').pop()) || 0)) + 1}`;
};

const saveTask = (fields, project) => {
  const key = nextKey();
  saveWorkItem('tickets', { key, ...fields, status: 'To Do', created: REPORT_DATE, project });
  return key;
};

export function createTask(input) {
  needMock();
  need(
    projects.some((p) => p.id === input.project),
    'ספרינט לא נמצא'
  );
  return { key: saveTask(taskFields(input), input.project) };
}

// A new sprint together with its tasks. Everything is checked before anything is saved.
export function checkPlan({ sprint, tasks }) {
  needMock();
  const project = projectFields(sprint ?? {});
  const checked = tasks.map((t, i) => {
    try {
      return taskFields(t);
    } catch (err) {
      if (err instanceof WorkError) throw new WorkError(`משימה ${i + 1}: ${err.message}`);
      throw err;
    }
  });
  return { project, tasks: checked };
}

export function createPlan(plan) {
  const { project, tasks } = checkPlan(plan);
  const id = saveProject(project);
  return { id, keys: tasks.map((fields) => saveTask(fields, id)) };
}

const existingTask = (key) => {
  const task = jira.tickets.find((t) => t.key === key);
  need(task, 'המשימה לא נמצאה');
  return task;
};

// What the edit form needs. On real data there is nothing to edit here.
export function taskForm(key) {
  if (MODE !== 'mock') return { editable: false };
  const task = existingTask(key);
  const options = workOptions();
  if (!options.sprints.includes(task.sprint)) options.sprints.push(task.sprint);
  if (!options.people.some((p) => p.id === task.assignee))
    options.people.push({ id: task.assignee, fullName: name(task.assignee) });
  return { ...options, statuses: STATUSES, task };
}

export function updateTask(key, input) {
  needMock();
  const current = existingTask(key);
  const fields = taskFields(input, current);
  const { status } = input;
  need(STATUSES.includes(status), 'סטטוס לא תקין');
  const reason = text(input.note);
  need(reason.length <= 300, 'ההערה ארוכה מדי (עד 300 תווים)');
  // A blocker's reason goes away with the block; other notes are history and stay.
  const note = status === 'Blocked' || current.status !== 'Blocked' ? reason : '';
  saveTaskEdit({
    ...current,
    ...fields,
    status,
    note: note || undefined,
    resolved: status === 'Done' ? (current.resolved ?? REPORT_DATE) : undefined,
  });
  return { key };
}

export function deleteTask(key) {
  needMock();
  saveTaskEdit({ ...existingTask(key), deleted: true });
  return { key };
}

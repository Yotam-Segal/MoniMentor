// Changes in Jira that the user makes from the screens. Nothing here runs by itself or from the agents.
import { MODE, readLive } from '@server/core/data.ts';
import { need } from '@server/core/errors.ts';
import type { ChangeResult } from '@shared/types.ts';
import { getConfig } from './config.ts';
import { refreshIssue } from './sync.ts';
import {
  jiraClient,
  discoverFields,
  pointsOf,
  adfText,
  personOf,
  userId,
  type JiraClient,
} from './jira.ts';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d+$/;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]*$/;
const MAX_PEOPLE = 1000;
// Writing is possible only on real data: mock tasks do not exist in Jira.
export const writable = () => MODE === 'live' && Boolean(getConfig().jira && readLive('jira'));
const client = () => {
  need(writable(), 'אפשר לערוך משימות רק בנתונים אמיתיים, כש-Jira מחובר');
  return jiraClient(getConfig().jira);
};
const issueKey = (value) => {
  need(ISSUE_KEY.test(value), 'מפתח משימה לא תקין');
  return value;
};

// A change is made only to a task that is in the data on screen. After moving to another Jira, an old proposal or an open
// form must not reach a task there.
const knownKey = (value) => {
  const key = issueKey(value);
  need(writable(), 'אפשר לערוך משימות רק בנתונים אמיתיים, כש-Jira מחובר');
  const known = readLive('jira').data.tickets.some((t) => t.key === key);
  need(known, `המשימה ${key} לא נמצאת ב-Jira שבשימוש עכשיו`, 404);
  return key;
};

// Plain text -> Atlassian Document Format, one paragraph per line.
const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: String(text)
    .split(/\r?\n/)
    .map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
});

// A text the way this Jira takes it: the organization's own Jira keeps plain text.
const richText = ({ onPremises }: JiraClient, text: string) => (onPremises ? text : adf(text));

// The fields present in the request, in Jira's shape. Absent ones are left untouched.
function toFields(jira: JiraClient, body, ids) {
  const fields: Record<string, unknown> = {};
  if (body.summary !== undefined) {
    const summary = String(body.summary).trim();
    need(summary && summary.length <= 255, 'צריך כותרת (עד 255 תווים)');
    fields.summary = summary;
  }
  if (body.description !== undefined)
    fields.description = String(body.description).trim()
      ? richText(jira, String(body.description))
      : null;
  if (body.assignee !== undefined)
    fields.assignee = body.assignee
      ? { [jira.onPremises ? 'name' : 'accountId']: String(body.assignee) }
      : null;
  if (body.due !== undefined) {
    need(!body.due || /^\d{4}-\d{2}-\d{2}$/.test(body.due), 'תאריך לא תקין');
    fields.duedate = body.due || null;
  }
  if (body.points !== undefined) {
    const n = body.points === '' || body.points === null ? null : Number(body.points);
    need(n === null || (Number.isFinite(n) && n >= 0), 'נקודות לא תקינות');
    fields[ids.pointField] = n;
  }
  return fields;
}

// Everyone a task can be assigned to. Large organizations have more people than one page holds.
async function assignable(get: JiraClient['get'], query: Record<string, string>) {
  const people = [];
  for (let startAt = 0; startAt < MAX_PEOPLE; startAt += 100) {
    const page = await get(
      `/user/assignable/search?${new URLSearchParams({ ...query, startAt: String(startAt), maxResults: '100' })}`
    );
    people.push(...page.map(personOf).map(({ accountId, name }) => ({ accountId, name })));
    if (page.length < 100) break;
  }
  return people;
}

export async function createOptions(project) {
  need(PROJECT_KEY.test(project), 'מפתח ספרינט לא תקין');
  const { get } = client();
  const types = await get(`/issue/createmeta/${project}/issuetypes`);
  const ids = await discoverFields(get);
  return {
    // Sub-tasks need a parent task, which this form does not offer.
    types: (types.issueTypes ?? types.values ?? [])
      .filter((t) => !t.subtask)
      .map((t) => ({ id: t.id, name: t.name })),
    people: await assignable(get, { project }),
    hasPoints: ids.points.length > 0,
  };
}

async function create(body) {
  const jira = client();
  const { get, request } = jira;
  const project = String(body.project ?? '');
  need(PROJECT_KEY.test(project), 'מפתח ספרינט לא תקין');
  need(/^\d+$/.test(body.type), 'צריך לבחור סוג משימה');
  need(body.summary !== undefined, 'צריך כותרת');
  const ids = await discoverFields(get);
  // Company- and team-managed projects use different points fields: take the one this issue type has.
  if (body.points !== undefined && body.points !== '') {
    const meta = await get(`/issue/createmeta/${project}/issuetypes/${body.type}?maxResults=200`);
    const available = (meta.fields ?? meta.values ?? []).map((x) => x.fieldId);
    ids.pointField = ids.points.find((id) => available.includes(id));
    need(ids.pointField, 'בסוג המשימה הזה אין שדה נקודות');
  }
  const optional = Object.fromEntries(
    Object.entries(body).filter(([, v]) => v !== '' && v !== null)
  );
  const fields = toFields(jira, { ...optional, summary: body.summary }, ids);
  const made = await request('POST', '/issue', {
    fields: { ...fields, project: { key: project }, issuetype: { id: String(body.type) } },
  });
  return made.key;
}

// Fresh from Jira (the synced copy truncates long descriptions).
export async function details(value: string) {
  const key = issueKey(value);
  const { get } = client();
  const ids = await discoverFields(get);
  const wanted = [
    'summary',
    'description',
    'assignee',
    'duedate',
    'status',
    'comment',
    ...ids.points,
  ].join(',');
  const { fields: f } = await get(`/issue/${key}?fields=${wanted}`);
  const { transitions } = await get(`/issue/${key}/transitions`);
  const people = await assignable(get, { issueKey: key });
  const assignee = userId(f.assignee);
  if (assignee && !people.some((p) => p.accountId === assignee)) {
    people.push({ accountId: assignee, name: f.assignee.displayName });
  }
  return {
    summary: f.summary,
    description: adfText(f.description).replace(/\n+$/, ''),
    assignee: assignee ?? '',
    due: f.duedate ?? '',
    points: pointsOf(f, ids) ?? '',
    hasPoints: ids.points.length > 0,
    status: f.status?.name,
    transitions: transitions.map((t) => ({ id: t.id, name: t.to?.name ?? t.name })),
    people,
    comments: (f.comment?.comments ?? []).slice(-10).map((c) => ({
      id: c.id,
      author: c.author?.displayName,
      date: c.created?.slice(0, 10),
      text: adfText(c.body).trim(),
    })),
  };
}

async function update(key, body) {
  const jira = client();
  const { get, request } = jira;
  const ids = await discoverFields(get);
  // Write back to the points field this issue actually has.
  if (body.points !== undefined) {
    const { fields: editable } = await get(`/issue/${key}/editmeta`);
    ids.pointField = ids.points.find((id) => id in editable);
    need(ids.pointField, 'אי אפשר לערוך נקודות במשימה הזאת');
  }
  const fields = toFields(jira, body, ids);
  need(Object.keys(fields).length, 'לא נבחר מה לשנות');
  await request('PUT', `/issue/${key}`, { fields });
}

// The change already happened; a failed re-read must not look like a failed change (and invite a duplicate).
async function done(key: string): Promise<ChangeResult> {
  try {
    await refreshIssue(key);
    return { key };
  } catch (err) {
    console.error('[jira refresh]', err.message);
    return { key, warning: 'השינוי נשמר ב-Jira, אבל הרענון נכשל. סנכרנו בהגדרות החיבורים.' };
  }
}

/** Creates a task in Jira and reads it back. Only for a request the user sent by a click. */
export const createIssue = async (body): Promise<ChangeResult> => done(await create(body));

/** Changes the fields that are sent. */
export async function updateIssue(value: string, body): Promise<ChangeResult> {
  const key = knownKey(value);
  await update(key, body);
  return done(key);
}

/** Moves a task to another status, by the id of one of its transitions. */
export async function moveIssue(value: string, transition): Promise<ChangeResult> {
  const key = knownKey(value);
  need(/^\d+$/.test(transition), 'סטטוס לא תקין');
  await client().request('POST', `/issue/${key}/transitions`, { transition: { id: transition } });
  return done(key);
}

/** Adds a comment to a task. */
export async function addComment(value: string, body): Promise<ChangeResult> {
  const key = knownKey(value);
  const text = String(body ?? '').trim();
  need(text && text.length <= 10000, 'תגובה ריקה או ארוכה מדי');
  const jira = client();
  await jira.request('POST', `/issue/${key}/comment`, { body: richText(jira, text) });
  return { key };
}

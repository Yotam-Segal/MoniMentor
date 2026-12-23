// Changes in Jira that the user makes from the screens. Nothing here runs by itself or from the agents.
import { MODE, readLive } from '@server/core/data.ts';
import { need } from '@server/core/errors.ts';
import type { ChangeResult } from '@shared/types.ts';
import { getConfig } from './config.ts';
import { refreshIssue } from './sync.ts';
import { jiraClient, discoverFields, pointsOf, adfText, userId } from './jira.ts';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d+$/;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]*$/;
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

// Plain text -> Atlassian Document Format (Cloud), one paragraph per line. Server/DC takes plain strings.
const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: String(text)
    .split(/\r?\n/)
    .map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
});
// A rich-text body in the shape the deployment expects.
const richText = (text, cloud) => (cloud ? adf(text) : String(text));

// The fields present in the request, in Jira's shape. Absent ones are left untouched.
function toFields(body, ids, cloud) {
  const fields: Record<string, unknown> = {};
  if (body.summary !== undefined) {
    const summary = String(body.summary).trim();
    need(summary && summary.length <= 255, 'צריך כותרת (עד 255 תווים)');
    fields.summary = summary;
  }
  if (body.description !== undefined)
    fields.description = String(body.description).trim() ? richText(body.description, cloud) : null;
  // Cloud assigns by accountId; Server/DC by username.
  if (body.assignee !== undefined)
    fields.assignee = body.assignee
      ? cloud
        ? { accountId: String(body.assignee) }
        : { name: String(body.assignee) }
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

const assignable = async (get, query) =>
  (
    await get(`/user/assignable/search?${new URLSearchParams({ ...query, maxResults: '100' })}`)
  ).map((u) => ({
    accountId: userId(u),
    name: u.displayName ?? u.name,
  }));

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
  const { get, request, cloud } = client();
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
  const fields = toFields({ ...optional, summary: body.summary }, ids, cloud);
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
  const assigneeId = userId(f.assignee);
  if (f.assignee && !people.some((p) => p.accountId === assigneeId)) {
    people.push({ accountId: assigneeId, name: f.assignee.displayName ?? f.assignee.name });
  }
  return {
    summary: f.summary,
    description: adfText(f.description).replace(/\n+$/, ''),
    assignee: assigneeId ?? '',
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
  const { get, request, cloud } = client();
  const ids = await discoverFields(get);
  // Write back to the points field this issue actually has.
  if (body.points !== undefined) {
    const { fields: editable } = await get(`/issue/${key}/editmeta`);
    ids.pointField = ids.points.find((id) => id in editable);
    need(ids.pointField, 'אי אפשר לערוך נקודות במשימה הזאת');
  }
  const fields = toFields(body, ids, cloud);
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
  const key = issueKey(value);
  await update(key, body);
  return done(key);
}

/** Moves a task to another status, by the id of one of its transitions. */
export async function moveIssue(value: string, transition): Promise<ChangeResult> {
  const key = issueKey(value);
  need(/^\d+$/.test(transition), 'סטטוס לא תקין');
  await client().request('POST', `/issue/${key}/transitions`, { transition: { id: transition } });
  return done(key);
}

/** Adds a comment to a task. */
export async function addComment(value: string, body): Promise<ChangeResult> {
  const key = issueKey(value);
  const text = String(body ?? '').trim();
  need(text && text.length <= 10000, 'תגובה ריקה או ארוכה מדי');
  const c = client();
  await c.request('POST', `/issue/${key}/comment`, { body: richText(text, c.cloud) });
  return { key };
}

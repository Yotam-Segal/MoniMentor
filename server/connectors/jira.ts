// Jira connector: Jira Cloud (REST v3, email + API token), or the organization's own Jira Server / Data Center (REST v2,
// a personal token or the Windows user). Syncing only reads; changes are in jiraWrite.ts.
import type { JiraKind } from '@shared/types.ts';
import { AppError, need, UpstreamError } from '@server/core/errors.ts';
import { orgFetch, serverAddress, type OrgResponse } from '@server/core/orgHttp.ts';
import { dropSession, sessionCookie } from './windowsSignIn.ts';
import { local, today, shiftDays } from './util.ts';

const MAX_ISSUES = 2000;

// Atlassian Document Format -> plain text.
export const adfText = (n) => {
  if (!n) return '';
  if (typeof n === 'string') return n;
  const inner = (n.content ?? []).map(adfText).join('');
  return (
    (n.text ?? '') + inner + (['paragraph', 'heading', 'listItem'].includes(n.type) ? '\n' : '')
  );
};

export function mapStatus(status, flagged) {
  const category = status?.statusCategory?.key;
  const name = status?.name ?? '';
  if (category === 'done') return 'Done';
  if (flagged || /block|hold|imped|חסום|מוקפא/i.test(name)) return 'Blocked';
  if (/review|qa|test|סקירה|בדיק/i.test(name)) return 'In Review';
  return category === 'indeterminate' ? 'In Progress' : 'To Do';
}

const SPRINT_STATE = { active: 'active', closed: 'completed', future: 'planned' };

export type JiraConfig = { baseUrl: string; email?: string; token?: string; projects?: string };
type JiraAnswer = { status: number; text: string };
type Send = (method: string, path: string, body?: string) => Promise<JiraAnswer>;
export type JiraClient = {
  /** The organization's own Jira. It names people by user name, and its texts are plain, not documents. */
  onPremises: boolean;
  // Jira's answers have no types yet, like the rest of the synced data.
  request: (method: string, path: string, body?: unknown) => Promise<any>;
  get: (path: string) => Promise<any>;
};

const isCloud = (base: string) =>
  /(^|\.)(atlassian\.(net|com)|jira\.com)$/i.test(new URL(base).hostname);

/** Which of the two kinds of Jira this address is. */
export const kindOf = ({ baseUrl }: Pick<JiraConfig, 'baseUrl'>): JiraKind =>
  isCloud(baseUrl) ? 'cloud' : 'organization';

/** How a connection signs in, for the connections screen. */
export function signInLabel({ baseUrl, email, token }: JiraConfig): string {
  if (isCloud(baseUrl)) return email ?? '';
  return token ? 'טוקן אישי' : 'משתמש Windows';
}

function cloudSender(base: string, { email, token }: JiraConfig): Send {
  need(email && token, 'ל-Jira Cloud צריך אימייל ו-API token');
  const auth = Buffer.from(`${email}:${token}`).toString('base64');
  return async (method, path, body) => {
    const res = await fetch(`${base}/rest/api/3${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${auth}`,
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body,
      signal: AbortSignal.timeout(30000),
    })
      .catch((err) => {
        throw new AppError('לא ניתן להגיע ל-Jira', 502, { cause: err });
      })
      .catch((err) => {
        throw new AppError('לא ניתן להגיע ל-Jira Cloud. בדקו את החיבור לאינטרנט', 502, {
          cause: err,
        });
      });
    return { status: res.status, text: await res.text() };
  };
}

// Besides 401, Jira tells that nobody is signed in by a redirect, a login page or an anonymous answer.
const signedOut = ({ status, headers }: OrgResponse) =>
  status === 401 ||
  (status >= 300 && status < 400) ||
  headers['x-ausername'] === 'anonymous' ||
  (status < 300 && /text\/html/i.test(headers['content-type'] ?? ''));

function onPremisesSender(base: string, { token }: JiraConfig): Send {
  const send = (method: string, path: string, body: string | undefined, auth: object) =>
    orgFetch(`${base}/rest/api/2${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...auth,
        ...(body && { 'Content-Type': 'application/json' }),
        // Jira refuses changes that come with session cookies and without this header.
        ...(method !== 'GET' && { 'X-Atlassian-Token': 'no-check' }),
      },
      body,
    });

  return async (method, path, body) => {
    if (token) {
      const answer = await send(method, path, body, { Authorization: `Bearer ${token}` });
      if (signedOut(answer))
        throw new UpstreamError('Jira דחה את הטוקן האישי – בדקו אותו, או צרו חדש', 401);
      return answer;
    }
    const cookie = await sessionCookie(base);
    const answer = await send(method, path, body, { Cookie: cookie });
    if (!signedOut(answer)) return answer;

    // The session ended: sign in again. Only reading is repeated by itself; a change is left to the user.
    await dropSession(base, cookie);
    const renewed = await sessionCookie(base);
    if (method !== 'GET')
      throw new UpstreamError('החיבור ל-Jira פג והתחדש עכשיו. השינוי לא נשמר, נסו שוב', 401);
    const second = await send(method, path, body, { Cookie: renewed });
    if (signedOut(second)) {
      await dropSession(base, renewed);
      throw new UpstreamError(
        'Jira לא מקבל את ההתחברות עם משתמש ה-Windows. אפשר להתחבר עם טוקן אישי במקום',
        401
      );
    }
    return second;
  };
}

/** A client for the Jira of this connection; the address tells which kind it is. */
export function jiraClient(cfg: JiraConfig): JiraClient {
  const base = serverAddress(cfg.baseUrl, 'Jira').replace(
    /^(https:\/\/[^/]+\.atlassian\.net)\/.*$/i,
    '$1'
  );
  const onPremises = !isCloud(base);
  const send = onPremises ? onPremisesSender(base, cfg) : cloudSender(base, cfg);

  const request = async (method: string, path: string, body?: unknown) => {
    const { status, text } = await send(method, path, body && JSON.stringify(body));
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    if (status < 200 || status >= 300) {
      // Jira explains refusals (missing field, no permission) in the body.
      const why = [...(data?.errorMessages ?? []), ...Object.values(data?.errors ?? {})].join('; ');
      throw new UpstreamError(why || `Jira ${path.split('?')[0]} → HTTP ${status}`, status);
    }
    return data;
  };
  return { onPremises, request, get: (path) => request('GET', path) };
}

/** What Jira knows a user by: an account id in the cloud, a user name on premises. */
export const userId = (user): string | null => user?.accountId ?? user?.name ?? null;

// Story points, sprint and the "flagged" marker are custom fields with a different id on every site.
export async function discoverFields(
  get
): Promise<{ points: string[]; sprint?: string; flag?: string; pointField?: string }> {
  const fields = await get('/field');
  return {
    points: fields.filter((f) => /^story points?( estimate)?$/i.test(f.name)).map((f) => f.id),
    sprint: fields.find((f) => f.schema?.custom?.endsWith(':gh-sprint'))?.id,
    flag: fields.find((f) => f.name === 'Flagged')?.id,
  };
}

export const issueFields = (ids) =>
  [
    'summary',
    'description',
    'assignee',
    'issuetype',
    'status',
    'created',
    'resolutiondate',
    'duedate',
    'project',
    ids.sprint,
    ids.flag,
    ...ids.points,
  ]
    .filter(Boolean)
    .join(',');

// Jira Server may send a sprint as text: "…Sprint@1f[id=7,state=ACTIVE,name=Sprint 3,startDate=…,goal=<null>]".
function readSprint(sprint) {
  if (typeof sprint !== 'string') return sprint;
  const value = (key: string) => {
    const found = sprint.match(new RegExp(`[[,]${key}=(.*?)(?=,[a-zA-Z]+=|\\]$)`, 's'))?.[1];
    return found === '<null>' ? undefined : found;
  };
  return {
    name: value('name'),
    state: value('state')?.toLowerCase(),
    startDate: value('startDate'),
    endDate: value('endDate'),
  };
}

export const sprintsOf = (issue, ids) =>
  ((ids.sprint && issue.fields[ids.sprint]) || []).map(readSprint).map((s) => ({
    name: s.name,
    start: s.startDate ? local(s.startDate).date : null,
    end: s.endDate ? local(s.endDate).date : null,
    state: SPRINT_STATE[s.state] ?? 'planned',
    raw: s.state,
  }));

export const pointsOf = (fields, ids) => ids.points.map((id) => fields[id]).find((v) => v != null);

export function toTicket(issue, ids) {
  const f = issue.fields;
  const mine = sprintsOf(issue, ids);
  const current = mine.find((s) => s.raw === 'active') ?? mine.at(-1);
  return {
    key: issue.key,
    title: f.summary,
    description: adfText(f.description).trim().slice(0, 1500),
    assignee: userId(f.assignee),
    type: f.issuetype?.name ?? 'Task',
    status: mapStatus(f.status, Boolean(ids.flag && f[ids.flag]?.length)),
    points: Number(pointsOf(f, ids) ?? 0),
    sprint: current?.name ?? null,
    created: local(f.created).date,
    resolved: f.resolutiondate ? local(f.resolutiondate).date : null,
    due: f.duedate ?? undefined,
    project: f.project.key,
  };
}

export const personOf = (u) => ({
  accountId: userId(u),
  name: u.displayName,
  email: u.emailAddress ?? null,
});

// Everything the search finds, up to MAX_ISSUES. The cloud pages by a token, Jira Server by position.
async function searchIssues({ get, onPremises }: JiraClient, jql: string, fields: string) {
  const issues = [];
  let next: Record<string, string> | null = {};
  while (next && issues.length < MAX_ISSUES) {
    const query = new URLSearchParams({ jql, fields, maxResults: '100', ...next });
    const page = await get(`${onPremises ? '/search' : '/search/jql'}?${query}`);
    const found = page.issues ?? [];
    issues.push(...found);
    if (onPremises)
      next = found.length && issues.length < page.total ? { startAt: String(issues.length) } : null;
    else next = page.nextPageToken ? { nextPageToken: page.nextPageToken } : null;
  }
  return issues;
}

export async function fetchJira(cfg: JiraConfig) {
  const client = jiraClient(cfg);
  const { get, onPremises } = client;

  const me = await get('/myself').catch((err) => {
    if (err.upstreamStatus === 404)
      throw new AppError(
        `לא נמצא אתר Jira בכתובת ${new URL(cfg.baseUrl).host} – בדקו את כתובת האתר`
      );
    if (err.upstreamStatus === 401 && !onPremises)
      throw new AppError('Jira דחה את ההתחברות – בדקו את האימייל ואת ה-API token');
    throw err;
  });

  const ids = await discoverFields(get);

  const wanted = (cfg.projects ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (wanted.some((k) => !/^[A-Z][A-Z0-9_]*$/.test(k)))
    throw new AppError('ספרינטים: מפתחות ספרינט מופרדים בפסיקים');
  // An organization's Jira may hold thousands of projects, most of them of no interest here.
  need(wanted.length || !onPremises, 'ב-Jira ארגוני צריך לציין לפחות מפתח ספרינט אחד');
  const scope = wanted.length ? `project in (${wanted.map((k) => `"${k}"`).join(',')}) AND ` : '';
  // Everything still open, plus whatever changed in the last half year.
  const jql = `${scope}(updated >= -180d OR (statusCategory != Done AND created >= -730d)) ORDER BY updated DESC`;
  const fieldList = issueFields(ids);

  const issues = await searchIssues(client, jql, fieldList);

  const people = new Map();
  const person = (u) => {
    const id = userId(u);
    if (id) people.set(id, personOf(u));
    return id;
  };
  person(me);

  const sprints = new Map();
  const projectKeys = new Set<string>(wanted);
  const tickets = issues.map((issue) => {
    projectKeys.add(issue.fields.project.key);
    person(issue.fields.assignee);
    for (const { raw, ...s } of sprintsOf(issue, ids)) sprints.set(s.name, s);
    return toTicket(issue, ids);
  });

  // Also projects without any task yet, so that the first one can be created from here.
  if (!wanted.length) {
    for (let startAt = 0; startAt < 500; startAt += 50) {
      const page = await get(`/project/search?startAt=${startAt}&maxResults=50`);
      for (const p of page.values ?? []) projectKeys.add(p.key);
      if (page.isLast !== false) break;
    }
  }

  const projects = [];
  for (const key of projectKeys) {
    let p;
    try {
      p = await get(`/project/${encodeURIComponent(key)}`);
    } catch (err) {
      if (err.upstreamStatus !== 404) throw err;
      continue;
    }
    const mine = tickets.filter((t) => t.project === p.key);
    const created = mine.map((t) => t.created).sort()[0] ?? shiftDays(today(), -30);
    const dues = mine
      .map((t) => t.due)
      .filter(Boolean)
      .sort();
    const halfYearAgo = shiftDays(today(), -180);
    projects.push({
      id: p.key,
      name: p.name,
      description: adfText(p.description).trim() || `ספרינט Jira ${p.key}`,
      ownerId: person(p.lead),
      start: created < halfYearAgo ? halfYearAgo : created,
      // Jira projects have no target date: the latest due date is used, otherwise 30 days ahead.
      target: dues.at(-1) ?? shiftDays(today(), 30),
      phase: 'פעיל',
    });
  }

  return {
    me: userId(me),
    people: [...people.values()],
    sprints: [...sprints.values()],
    tickets,
    projects,
  };
}

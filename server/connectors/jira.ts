// Jira connector. Supports Jira Cloud (REST v3, email + API token, Basic auth) and on-prem
// Jira Server/Data Center (REST v2, Personal Access Token as a Bearer, for a closed network, with an
// optional CA file for a self-signed certificate). Syncing only reads; changes are in jiraWrite.ts.
import { AppError, UpstreamError } from '@server/core/errors.ts';
import { httpRequest, isTlsError, untrustedCertificateMessage } from '@server/core/trust.ts';
import { local, today, shiftDays } from './util.ts';

const MAX_ISSUES = 2000;

// Atlassian Document Format (Cloud) -> plain text. Server/DC descriptions are already strings, which pass through.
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

/** Cloud identifies people by accountId; Server/DC by username ("name"). One id downstream, whichever it is. */
export const userId = (u) => u?.accountId ?? u?.name ?? u?.key ?? null;

/** Whether the saved connection is Jira Cloud. Unset deployment is inferred from the address, so old connections keep working. */
export const isCloud = (cfg) =>
  cfg.deployment ? cfg.deployment !== 'server' : /\.atlassian\.net/i.test(cfg.baseUrl ?? '');

export function jiraClient(cfg) {
  const cloud = isCloud(cfg);
  const apiBase = `/rest/api/${cloud ? '3' : '2'}`;
  const base = cfg.baseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/^(https:\/\/[^/]+\.atlassian\.net)\/.*$/i, '$1');
  if (!/^https?:\/\//.test(base)) {
    throw new AppError('כתובת ה-Jira חייבת להתחיל ב-https:// (או http:// ברשת פנימית)');
  }
  // Cloud needs the e-mail for Basic auth; Server/DC authenticates the PAT as a Bearer token.
  if (cloud && !cfg.email) throw new AppError('ב-Jira Cloud צריך גם אימייל');
  const authorization = cloud
    ? `Basic ${Buffer.from(`${cfg.email}:${cfg.token}`).toString('base64')}`
    : `Bearer ${cfg.token}`;

  const request = async (method: string, path: string, body?: unknown) => {
    const res = await httpRequest(`${base}${apiBase}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: authorization,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      timeoutMs: 30000,
      caCertPath: cfg.caCertPath || null,
    }).catch((err) => {
      if (isTlsError(err)) throw new AppError(untrustedCertificateMessage('Jira', base));
      throw new AppError('לא ניתן להגיע ל-Jira', 502, { cause: err });
    });
    let data = null;
    try {
      data = res.text ? JSON.parse(res.text) : null;
    } catch {
      /* not JSON (an HTML login or proxy page) */
    }
    if (!res.ok) {
      // Jira explains refusals (missing field, no permission) in the body.
      const why = [...(data?.errorMessages ?? []), ...Object.values(data?.errors ?? {})].join('; ');
      throw new UpstreamError(why || `Jira ${path.split('?')[0]} → HTTP ${res.status}`, res.status);
    }
    return data;
  };
  return { request, get: (path) => request('GET', path), cloud };
}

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

export const sprintsOf = (issue, ids) =>
  ((ids.sprint && issue.fields[ids.sprint]) || []).map((s) => ({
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
  name: u.displayName ?? u.name,
  email: u.emailAddress ?? null,
});

// Cloud pages search with an opaque nextPageToken on /search/jql; Server/DC uses /search with startAt.
async function searchIssues(client, jql, fieldList) {
  const issues = [];
  if (client.cloud) {
    let pageToken = '';
    do {
      const query = new URLSearchParams({
        jql,
        fields: fieldList,
        maxResults: '100',
        ...(pageToken && { nextPageToken: pageToken }),
      });
      const page = await client.get(`/search/jql?${query}`);
      issues.push(...(page.issues ?? []));
      pageToken = page.nextPageToken ?? '';
    } while (pageToken && issues.length < MAX_ISSUES);
  } else {
    let startAt = 0;
    for (;;) {
      const query = new URLSearchParams({
        jql,
        fields: fieldList,
        startAt: String(startAt),
        maxResults: '100',
      });
      const page = await client.get(`/search?${query}`);
      const batch = page.issues ?? [];
      issues.push(...batch);
      startAt += batch.length;
      if (!batch.length || startAt >= (page.total ?? 0) || issues.length >= MAX_ISSUES) break;
    }
  }
  return issues;
}

// All project keys, so the first task of an empty project can still be created from here.
async function allProjectKeys(client) {
  const keys = new Set<string>();
  if (client.cloud) {
    for (let startAt = 0; startAt < 500; startAt += 50) {
      const page = await client.get(`/project/search?startAt=${startAt}&maxResults=50`);
      for (const p of page.values ?? []) keys.add(p.key);
      if (page.isLast !== false) break;
    }
  } else {
    // Server/DC returns the full list in one array.
    for (const p of (await client.get('/project')) ?? []) keys.add(p.key);
  }
  return keys;
}

export async function fetchJira(cfg) {
  const client = jiraClient(cfg);
  const { get } = client;

  const me = await get('/myself').catch((err) => {
    if (err.upstreamStatus === 404)
      throw new AppError(
        `לא נמצא Jira בכתובת ${new URL(cfg.baseUrl).host} – בדקו את כתובת האתר ואת סוג ההתקנה (ענן/ארגוני)`
      );
    if (err.upstreamStatus === 401)
      throw new AppError(
        client.cloud
          ? 'Jira דחה את ההתחברות – בדקו את האימייל ואת ה-API token'
          : 'Jira דחה את ה-Personal Access Token – בדקו אותו ואת כתובת האתר'
      );
    throw err;
  });

  const ids = await discoverFields(get);

  const wanted = (cfg.projects ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (wanted.some((k) => !/^[A-Z][A-Z0-9_]*$/.test(k)))
    throw new AppError('ספרינטים: מפתחות ספרינט מופרדים בפסיקים');
  const scope = wanted.length ? `project in (${wanted.map((k) => `"${k}"`).join(',')}) AND ` : '';
  // Everything still open, plus whatever changed in the last half year.
  const jql = `${scope}(updated >= -180d OR (statusCategory != Done AND created >= -730d)) ORDER BY updated DESC`;

  const issues = await searchIssues(client, jql, issueFields(ids));

  const people = new Map();
  const person = (u) => {
    const id = userId(u);
    if (!id) return null;
    people.set(id, personOf(u));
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

  if (!wanted.length) for (const key of await allProjectKeys(client)) projectKeys.add(key);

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

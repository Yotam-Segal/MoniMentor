// Jira Cloud connector (REST v3, email + API token). Syncing only reads; changes are in jiraWrite.ts.
import { AppError, UpstreamError } from '@server/core/errors.ts';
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

export function jiraClient(cfg) {
  const base = cfg.baseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/^(https:\/\/[^/]+\.atlassian\.net)\/.*$/i, '$1');
  if (!/^https:\/\//.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(base)) {
    throw new AppError('כתובת ה-Jira חייבת להתחיל ב-https://');
  }
  const auth = Buffer.from(`${cfg.email}:${cfg.token}`).toString('base64');

  const request = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${base}/rest/api/3${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${auth}`,
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    }).catch((err) => {
      throw new AppError('לא ניתן להגיע ל-Jira', 502, { cause: err });
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    if (!res.ok) {
      // Jira explains refusals (missing field, no permission) in the body.
      const why = [...(data?.errorMessages ?? []), ...Object.values(data?.errors ?? {})].join('; ');
      throw new UpstreamError(why || `Jira ${path.split('?')[0]} → HTTP ${res.status}`, res.status);
    }
    return data;
  };
  return { request, get: (path) => request('GET', path) };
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
    assignee: f.assignee?.accountId ?? null,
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
  accountId: u.accountId,
  name: u.displayName,
  email: u.emailAddress ?? null,
});

export async function fetchJira(cfg) {
  const { get } = jiraClient(cfg);

  const me = await get('/myself').catch((err) => {
    if (err.upstreamStatus === 404)
      throw new AppError(
        `לא נמצא אתר Jira בכתובת ${new URL(cfg.baseUrl).host} – בדקו את כתובת האתר`
      );
    if (err.upstreamStatus === 401)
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
  const scope = wanted.length ? `project in (${wanted.map((k) => `"${k}"`).join(',')}) AND ` : '';
  // Everything still open, plus whatever changed in the last half year.
  const jql = `${scope}(updated >= -180d OR (statusCategory != Done AND created >= -730d)) ORDER BY updated DESC`;
  const fieldList = issueFields(ids);

  const issues = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({
      jql,
      fields: fieldList,
      maxResults: '100',
      ...(pageToken && { nextPageToken: pageToken }),
    });
    const page = await get(`/search/jql?${query}`);
    issues.push(...(page.issues ?? []));
    pageToken = page.nextPageToken ?? '';
  } while (pageToken && issues.length < MAX_ISSUES);

  const people = new Map();
  const person = (u) => {
    if (!u?.accountId) return null;
    people.set(u.accountId, personOf(u));
    return u.accountId;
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
    me: me.accountId,
    people: [...people.values()],
    sprints: [...sprints.values()],
    tickets,
    projects,
  };
}

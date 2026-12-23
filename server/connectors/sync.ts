// Connects, syncs and disconnects the sources. Synced data is cached locally (git-ignored).
import { fetchJira } from './jira.ts';
import { fetchGit } from './git.ts';
import { fetchMatomo, DEFAULT_MATOMO_URL } from './matomo.ts';
import { fetchConfluence } from './confluence.ts';
import { fetchExchange } from './exchange.ts';
import type { ConnectionStatus, SourceId } from '@shared/types.ts';
import { readLive, writeLive, deleteLive, reload, setMode, MODE, team } from '@server/core/data.ts';
import { AppError, need } from '@server/core/errors.ts';
import { getConfig, cleanValues, saveSource, clearAll } from './config.ts';
import {
  jiraClient,
  discoverFields,
  issueFields,
  toTicket,
  sprintsOf,
  personOf,
  userId,
} from './jira.ts';

const SOURCES = [
  {
    id: 'jira',
    label: 'Jira',
    fetch: fetchJira,
    hint: (c) =>
      `${c.baseUrl}${c.email ? ` · ${c.email}` : ''}${c.projects ? ` · ${c.projects}` : ''}`,
    summary: (d) => `${d.projects.length} ספרינטים · ${d.tickets.length} משימות`,
  },
  {
    id: 'git',
    label: 'GitLab / GitHub',
    fetch: fetchGit,
    hint: (c) =>
      `${c.kind === 'github' ? 'GitHub' : 'GitLab'}${c.baseUrl ? ` · ${c.baseUrl}` : ''}${c.repos ? ` · ${c.repos}` : ''}`,
    summary: (d) =>
      `${d.repos.length} מאגרים · ${d.commits.length} קומיטים ב-90 יום${d.skipped.length ? ` · דולגו: ${d.skipped.join(', ')}` : ''}`,
  },
  {
    id: 'confluence',
    label: 'Confluence',
    fetch: fetchConfluence,
    hint: (c) => `${c.baseUrl}${c.email ? ` · ${c.email}` : ''}`,
    summary: (d) => `${d.spaces.length} מרחבים (spaces)`,
  },
  {
    id: 'matomo',
    label: 'Matomo (אנליטיקס)',
    fetch: fetchMatomo,
    hint: (c) => `${c.url || DEFAULT_MATOMO_URL} · ${c.username}`,
    summary: (d) => `${d.visits} ביקורים · ${d.uniqueVisitors} מבקרים ייחודיים (30 יום)`,
  },
  {
    id: 'exchange',
    label: 'Exchange (מייל)',
    fetch: fetchExchange,
    hint: (c) => c.email,
    summary: (d) => `${d.folder}: ${d.unread} לא נקראו מתוך ${d.total}`,
  },
];

// An address for a team member, typed in the app, kept with the person.
export async function setPersonEmail(personId, value) {
  need(
    MODE === 'live' && team.some((p) => p.id === personId),
    'אפשר להגדיר מייל רק לעובד בנתונים אמיתיים'
  );
  const email = String(value ?? '')
    .trim()
    .toLowerCase();
  if (email && !/^[^\s@/?#]+@[^\s@/?#]+\.[^\s@/?#]+$/.test(email))
    throw new AppError('כתובת מייל לא תקינה');
  const all = readLive('emails') ?? {};
  if (email) all[personId] = email;
  else delete all[personId];
  writeLive('emails', all);
  refresh();
  return connectionStatus();
}

const errors: Record<string, string> = {};
let running = null;

const sourceOf = (id) => {
  const source = SOURCES.find((s) => s.id === id);
  need(source, 'מקור לא מוכר', 404);
  return source;
};
const store = (id, data) => writeLive(id, { syncedAt: new Date().toISOString(), data });
const refresh = () => {
  if (MODE === 'live') reload();
};

export function connectionStatus(): ConnectionStatus {
  const config = getConfig();
  const sources = SOURCES.map((s) => {
    const cached = readLive(s.id);
    return {
      id: s.id as SourceId,
      label: s.label,
      configured: Boolean(config[s.id]),
      hint: config[s.id] ? s.hint(config[s.id]) : null,
      syncedAt: cached?.syncedAt ?? null,
      summary: cached ? s.summary(cached.data) : null,
      error: errors[s.id] ?? null,
    };
  });
  return {
    mode: MODE,
    anyConnected: sources.some((s) => s.configured),
    canUseLive: sources.some((s) => s.syncedAt),
    syncing: Boolean(running),
    sources,
  };
}

/** Switches between the mock and the synced data. */
export function changeMode(mode: unknown): ConnectionStatus {
  need(mode === 'mock' || mode === 'live', 'מצב לא תקין');
  need(mode === 'mock' || connectionStatus().canUseLive, 'קודם צריך לסנכרן לפחות מקור אחד');
  setMode(mode);
  return connectionStatus();
}

// The details are saved only after they were proven to work.
export async function connect(id, values) {
  const source = sourceOf(id);
  const clean = cleanValues(id, values);
  if (!clean) throw new AppError('חסרים פרטי חיבור');
  let data;
  try {
    data = await source.fetch(clean);
  } catch (err) {
    throw new AppError(err.message);
  }
  saveSource(id, clean);
  store(id, data);
  delete errors[id];
  refresh();
  return connectionStatus();
}

const forget = (id) => {
  deleteLive(id);
  delete errors[id];
};
// Live mode without any data has nothing to show.
const afterDisconnect = () => {
  if (MODE === 'live' && !SOURCES.some((s) => readLive(s.id))) setMode('mock');
  else refresh();
  return connectionStatus();
};

// Disconnecting removes both the saved details and the data pulled with them.
export function disconnect(id) {
  sourceOf(id);
  saveSource(id, null);
  forget(id);
  return afterDisconnect();
}

export function disconnectAll() {
  clearAll();
  SOURCES.forEach((s) => forget(s.id));
  deleteLive('schedule-results');
  return afterDisconnect();
}

// After a change made from here, re-read just that issue: Jira's search index lags behind writes.
export async function refreshIssue(key) {
  const config = getConfig().jira;
  const cached = readLive('jira');
  if (!config || !cached) return;
  const { get } = jiraClient(config);
  const ids = await discoverFields(get);
  const issue = await get(`/issue/${key}?fields=${issueFields(ids)}`);

  const data = readLive('jira').data;
  const ticket = toTicket(issue, ids);
  const at = data.tickets.findIndex((t) => t.key === key);
  if (at >= 0) data.tickets[at] = ticket;
  else data.tickets.unshift(ticket);
  const user = issue.fields.assignee;
  if (userId(user) && !data.people.some((p) => p.accountId === userId(user)))
    data.people.push(personOf(user));
  for (const { raw, ...s } of sprintsOf(issue, ids))
    if (!data.sprints.some((x) => x.name === s.name)) data.sprints.push(s);
  writeLive('jira', { ...readLive<object>('jira'), data });
  refresh();
}

// A failing source keeps its previous data and does not stop the others.
async function syncOne(s) {
  const config = getConfig()[s.id];
  if (!config) return;
  // Disconnected or changed while we were fetching: the result no longer belongs here.
  const identity = (c) => JSON.stringify(c);
  const stale = () => identity(getConfig()[s.id]) !== identity(config);
  try {
    const data = await s.fetch(config);
    if (stale()) return;
    store(s.id, data);
    delete errors[s.id];
  } catch (err) {
    console.error(`[sync ${s.id}]`, err.message);
    if (!stale()) errors[s.id] = err.message;
  }
}

async function run() {
  await Promise.all(SOURCES.map(syncOne));
  refresh();
}

export async function syncAll() {
  running ??= run().finally(() => (running = null));
  await running;
  return connectionStatus();
}

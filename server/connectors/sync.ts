// Connects, syncs and disconnects the sources. Synced data is cached locally (git-ignored).
import { fetchJira } from './jira.ts';
import { fetchGithub } from './github.ts';
import { fetchGitlab, type GitData, type GitlabConfig } from './gitlab.ts';
import { fetchConfluence, type ConfluenceConfig } from './confluence.ts';
import { fetchMatomo, type MatomoConfig } from './matomo.ts';
import { fetchCalendar } from './calendar.ts';
import { fetchExchange, servicesAddress, type ExchangeConfig } from './exchange.ts';
import { outlookDrafts } from './outlookDrafts.ts';
import { fetchMicrosoft, startDeviceCode, pollDeviceCode } from './microsoft.ts';
import type { ConnectionStatus, JiraKind, MicrosoftLogin, SourceId } from '@shared/types.ts';
import {
  OUTLOOK_SOURCES,
  activeOutlook,
  chooseOutlook,
  type OutlookSource,
  readLive,
  writeLive,
  deleteLive,
  reload,
  setMode,
  teamEmails,
  MODE,
  team,
} from '@server/core/data.ts';
import { AppError, need } from '@server/core/errors.ts';
import { forgetModelKeys } from '@server/core/llm.ts';
import { getConfig, cleanValues, saveSource, clearAll } from './config.ts';
import {
  jiraClient,
  kindOf,
  discoverFields,
  issueFields,
  toTicket,
  signInLabel,
  sprintsOf,
  personOf,
  userId,
  type JiraConfig,
} from './jira.ts';

const gitSummary = ({ repos, commits, skipped }: GitData) =>
  `${repos.length} מאגרים · ${commits.length} קומיטים ב-90 יום${skipped.length ? ` · דולגו: ${skipped.join(', ')}` : ''}`;

const outlookSummary = ({
  account,
  own,
  byEmail,
}: {
  account: string;
  own: unknown[];
  byEmail: object;
}) => `${account} · ${own.length} אירועים שלי · יומנים של ${Object.keys(byEmail).length} אנשים`;
// They look up calendars by the addresses that the other sources bring.
const BY_ADDRESS = ['exchange', 'microsoft'];
const isOutlook = (id: string): id is OutlookSource =>
  (OUTLOOK_SOURCES as readonly string[]).includes(id);
// A way to connect Outlook that is saved but not in use is left alone until it is chosen.
const inUse = ({ id }: { id: string }) => {
  const active = activeOutlook();
  return !isOutlook(id) || !active || id === active;
};

const SOURCES = [
  {
    id: 'jira',
    label: 'Jira',
    fetch: (cfg) => fetchJira(cfg as JiraConfig),
    hint: (c) => `${c.baseUrl} · ${signInLabel(c)}${c.projects ? ` · ${c.projects}` : ''}`,
    summary: (d) => `${d.projects.length} ספרינטים · ${d.tickets.length} משימות`,
  },
  {
    id: 'github',
    label: 'GitHub',
    fetch: fetchGithub,
    hint: (c) => c.repos || 'כל המאגרים',
    summary: gitSummary,
  },
  {
    id: 'gitlab',
    label: 'GitLab',
    fetch: (cfg) => fetchGitlab(cfg as GitlabConfig),
    hint: (c) => `${c.baseUrl} · ${c.projects || 'כל הפרויקטים שלי'}`,
    summary: gitSummary,
  },
  {
    id: 'confluence',
    label: 'Confluence',
    fetch: (cfg) => fetchConfluence(cfg as ConfluenceConfig),
    hint: (c) => `${c.baseUrl} · ${c.token ? 'טוקן אישי' : 'משתמש Windows'}`,
    summary: (d) => `${d.spaces.length} מרחבים (spaces)`,
  },
  {
    id: 'matomo',
    label: 'Matomo (אנליטיקס)',
    fetch: (cfg) => fetchMatomo(cfg as MatomoConfig),
    hint: (c) => `${c.url} · ${c.username}`,
    summary: (d) => `${d.visits} ביקורים · ${d.uniqueVisitors} מבקרים ייחודיים (30 יום)`,
  },
  {
    id: 'calendar',
    label: 'קישור ICS (היומן שלי בלבד)',
    fetch: fetchCalendar,
    hint: () => 'קישור ICS שמור', // the link itself is a secret
    summary: (d) => `${d.events.length} אירועים`,
  },
  {
    id: 'exchange',
    label: 'Exchange ארגוני (יומן ומיילים)',
    fetch: (cfg) => fetchExchange(cfg as ExchangeConfig, { emails: teamEmails() }),
    hint: (c) => `${new URL(servicesAddress(c.url)).host} · משתמש Windows, קריאה בלבד`,
    summary: outlookSummary,
  },
  {
    id: 'microsoft',
    label: 'Microsoft בענן (מיילים ויומנים משותפים)',
    fetch: (cfg) =>
      fetchMicrosoft(cfg, {
        emails: teamEmails(),
        onRefreshToken: (t) => keepToken(cfg.clientId, t),
      }),
    hint: () => 'מחובר בהתחברות Microsoft: קריאה בלבד של יומנים ומיילים',
    summary: outlookSummary,
    details: (d) =>
      d.calendars.map((c) => ({ name: c.name, owner: c.owner, email: c.email, error: c.error })),
  },
];

// Microsoft replaces the refresh token on every use.
export function keepToken(clientId, refreshToken) {
  const current = getConfig().microsoft;
  if (current?.clientId === clientId) saveSource('microsoft', { ...current, refreshToken });
}

// The one sign-in that may be waiting for the user to enter its code.
let login: MicrosoftLogin | null = null;

export async function startMicrosoftLogin(clientId) {
  const id = String(clientId ?? '').trim();
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
    throw new AppError('Client ID לא תקין (צריך להיות בצורת xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)');
  let flow;
  try {
    flow = await startDeviceCode(id);
  } catch (err) {
    throw new AppError(err.message);
  }
  const mine = (login = { userCode: flow.user_code, url: flow.verification_uri, error: null });
  finishLogin(mine, id, flow).catch((err) => {
    console.error('[microsoft login]', err.message);
    mine.error = err.message;
  });
  return connectionStatus();
}

async function finishLogin(mine, clientId, flow) {
  const tokens = await pollDeviceCode(clientId, flow, () => login !== mine);
  if (!tokens) return;
  let cfg = { clientId, refreshToken: tokens.refresh_token };
  const data = await fetchMicrosoft(cfg, {
    emails: teamEmails(),
    onRefreshToken: (t) => (cfg = { ...cfg, refreshToken: t }),
  });
  if (login !== mine) return; // cancelled meanwhile
  saveSource('microsoft', cfg);
  store('microsoft', data);
  chooseOutlook('microsoft');
  delete errors.microsoft;
  login = null;
  refresh();
}

export const cancelMicrosoftLogin = () => {
  login = null;
  return connectionStatus();
};

// An address for a team member, typed in the app, used to find their calendar.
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
  // Look for that calendar right away.
  await syncByAddress();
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
      isOutlook: isOutlook(s.id),
      isActive: Boolean(config[s.id]) && inUse(s),
      hint: config[s.id] ? s.hint(config[s.id]) : null,
      syncedAt: cached?.syncedAt ?? null,
      summary: cached ? s.summary(cached.data) : null,
      error: errors[s.id] ?? null,
      details: cached && s.details ? s.details(cached.data) : null,
    };
  });
  return {
    mode: MODE,
    anyConnected: sources.some((s) => s.configured),
    canUseLive: sources.some((s) => s.syncedAt),
    syncing: Boolean(running),
    microsoftLogin: login && { ...login },
    outlookDrafts: outlookDrafts(),
    jiraKinds: jiraKinds(),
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
  if (id === 'microsoft') throw new AppError('את Microsoft מחברים דרך כפתור ההתחברות');
  const source = sourceOf(id);
  const clean = cleanValues(id, values);
  if (!clean) throw new AppError('חסרים פרטי חיבור');
  let data;
  try {
    data = await source.fetch(clean);
  } catch (err) {
    throw new AppError(err.message);
  }
  if (id === 'jira')
    saveSource('jiraSaved', { ...savedJira(), [kindOf(clean as JiraConfig)]: clean });
  saveSource(id, clean);
  store(id, data);
  if (isOutlook(id)) {
    // A sign-in to Microsoft that is still waiting would later take the place of what was just connected.
    login = null;
    chooseOutlook(id);
  }
  delete errors[id];
  refresh();
  return connectionStatus();
}

/** Switches to another connected way to Outlook, and syncs it. If it has no data to show, the previous one stays. */
export async function activateOutlook(id: unknown): Promise<ConnectionStatus> {
  need(typeof id === 'string' && isOutlook(id), 'סוג החיבור לא מוכר');
  need(getConfig()[id], 'קודם צריך להתחבר בסוג הזה');
  await syncOne(sourceOf(id));
  need(readLive(id), errors[id] ?? 'החיבור הזה לא זמין כרגע');
  login = null;
  chooseOutlook(id);
  refresh();
  return connectionStatus();
}

// ---- The two kinds of Jira. The one in use is saved as `jira`, like any source; `jiraSaved` remembers both. ----

type SavedJira = Partial<Record<JiraKind, JiraConfig>>;
function savedJira(): SavedJira {
  const { jira, jiraSaved } = getConfig();
  return { ...jiraSaved, ...(jira && { [kindOf(jira)]: jira }) };
}
const jiraKinds = (): ConnectionStatus['jiraKinds'] => {
  const { jira } = getConfig();
  return { active: jira ? kindOf(jira) : null, saved: Object.keys(savedJira()) as JiraKind[] };
};

/** Switches to the other saved Jira and reads it. If it cannot be read, the previous one stays. */
export async function activateJira(kind: unknown): Promise<ConnectionStatus> {
  need(kind === 'cloud' || kind === 'organization', 'סוג החיבור לא מוכר');
  const config = savedJira()[kind];
  need(config, 'קודם צריך להתחבר בסוג הזה');
  return connect('jira', config);
}

// Moves to the Jira that is still saved, if there is one. Its data has to be read again.
async function disconnectJira(): Promise<ConnectionStatus> {
  const { jira } = getConfig();
  const others = savedJira();
  if (jira) delete others[kindOf(jira)];
  const [next] = Object.values(others);
  saveSource('jiraSaved', next ? others : null);
  saveSource('jira', next ?? null);
  forget('jira');
  if (next) await syncOne(sourceOf('jira'));
  return afterDisconnect();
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
export async function disconnect(id: string): Promise<ConnectionStatus> {
  sourceOf(id);
  if (id === 'jira') return disconnectJira();
  if (id === 'microsoft') login = null;
  saveSource(id, null);
  forget(id);
  return afterDisconnect();
}

export function disconnectAll() {
  login = null;
  clearAll();
  SOURCES.forEach((s) => forget(s.id));
  deleteLive('schedule-results');
  deleteLive('outlook');
  forgetModelKeys();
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

  // The user moved to another Jira meanwhile: this task does not belong to its data.
  if (getConfig().jira?.baseUrl !== config.baseUrl) return;
  const data = readLive('jira').data;
  const ticket = toTicket(issue, ids);
  const at = data.tickets.findIndex((t) => t.key === key);
  if (at >= 0) data.tickets[at] = ticket;
  else data.tickets.unshift(ticket);
  const user = issue.fields.assignee;
  if (user && !data.people.some((p) => p.accountId === userId(user)))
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
  const identity = (c) => JSON.stringify(c && { ...c, refreshToken: undefined });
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

const syncByAddress = () =>
  Promise.all(SOURCES.filter((s) => BY_ADDRESS.includes(s.id) && inUse(s)).map(syncOne));

async function run() {
  await Promise.all(SOURCES.filter((s) => !BY_ADDRESS.includes(s.id) && inUse(s)).map(syncOne));
  await syncByAddress();
  refresh();
}

export async function syncAll() {
  running ??= run().finally(() => (running = null));
  await running;
  return connectionStatus();
}

// Connection details, kept on this machine (git-ignored) until the user disconnects. Never sent to the browser.
import { readLive, writeLive } from '@server/core/data.ts';

export const FIELDS = {
  // true = required. Jira Cloud also needs the e-mail and the token; jira.ts checks that by the address.
  jira: { baseUrl: true, email: false, token: false, projects: false },
  github: { token: true, repos: false },
  gitlab: { baseUrl: true, token: true, projects: false },
  // Confluence: the organization's own server, Windows user or an optional personal token.
  confluence: { baseUrl: true, token: false },
  // Matomo analytics: the user's own login, read-only.
  matomo: { url: true, username: true, password: true },
  calendar: { url: true },
  exchange: { url: true, email: true },
  microsoft: { clientId: true, refreshToken: true }, // set by the sign-in flow only
};

const complete = (id, v) =>
  Boolean(v) && Object.entries(FIELDS[id]).every(([k, required]) => !required || v[k]);

// Before anything was saved or disconnected from the UI, values from .env count. Afterwards .env is ignored,
// so that disconnecting really disconnects.
function fromEnv() {
  const e = process.env;
  const all = {
    jira: {
      baseUrl: e.JIRA_BASE_URL,
      email: e.JIRA_EMAIL,
      token: e.JIRA_API_TOKEN,
      projects: e.JIRA_PROJECTS,
    },
    github: { token: e.GITHUB_TOKEN, repos: e.GITHUB_REPOS },
    gitlab: { baseUrl: e.GITLAB_BASE_URL, token: e.GITLAB_TOKEN, projects: e.GITLAB_PROJECTS },
    confluence: { baseUrl: e.CONFLUENCE_BASE_URL, token: e.CONFLUENCE_TOKEN },
    matomo: { url: e.MATOMO_URL, username: e.MATOMO_USERNAME, password: e.MATOMO_PASSWORD },
    calendar: { url: e.OUTLOOK_ICS_URL },
    exchange: { url: e.EXCHANGE_URL, email: e.EXCHANGE_EMAIL },
  };
  return Object.fromEntries(Object.entries(all).filter(([id, v]) => complete(id, v)));
}

export const getConfig = () => readLive('connections') ?? fromEnv();

// Keeps only known fields; returns null when a required one is missing.
export function cleanValues(id, values) {
  const v = Object.fromEntries(
    Object.keys(FIELDS[id]).map((k) => [
      k,
      String(values?.[k] ?? '')
        .trim()
        .slice(0, 2000),
    ])
  );
  return complete(id, v) ? v : null;
}

export function saveSource(id, values) {
  const next = { ...getConfig() };
  if (values) next[id] = values;
  else delete next[id];
  writeLive('connections', next);
}

export const clearAll = () => writeLive('connections', {});

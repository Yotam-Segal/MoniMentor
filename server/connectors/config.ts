// Connection details, kept on this machine (git-ignored) until the user disconnects. Never sent to the browser.
import { readLive, writeLive } from '@server/core/data.ts';

export const FIELDS = {
  jira: { baseUrl: true, email: true, token: true, projects: false }, // true = required
  github: { token: true, repos: false },
  calendar: { url: true },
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
    calendar: { url: e.OUTLOOK_ICS_URL },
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

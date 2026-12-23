// Connection details, kept on this machine (git-ignored) until the user disconnects. Never sent to the browser.
import { readLive, writeLive } from '@server/core/data.ts';

export const FIELDS = {
  // true = required. email is optional here (required only for Cloud, checked in the connector),
  // so an on-prem Server/DC connection needs only a base URL and a Personal Access Token.
  jira: {
    deployment: false,
    baseUrl: true,
    email: false,
    token: true,
    projects: false,
    caCertPath: false,
  },
  // One git source: `kind` chooses GitLab (default) or GitHub, `baseUrl` is that server's address.
  git: { kind: false, baseUrl: false, token: true, repos: false, caCertPath: false },
  matomo: { url: false, username: true, password: true }, // url has a default; Windows cert store trusted
  confluence: { deployment: false, baseUrl: true, email: false, token: true, caCertPath: false },
  // Windows Integrated Authentication: no password, and the machine's cert store is trusted (no CA file).
  exchange: { ewsUrl: true, email: true },
};

const complete = (id, v) =>
  Boolean(v) && Object.entries(FIELDS[id]).every(([k, required]) => !required || v[k]);

// Before anything was saved or disconnected from the UI, values from .env count. Afterwards .env is ignored,
// so that disconnecting really disconnects.
function fromEnv() {
  const e = process.env;
  const all = {
    jira: {
      deployment: e.JIRA_DEPLOYMENT,
      baseUrl: e.JIRA_BASE_URL,
      email: e.JIRA_EMAIL,
      token: e.JIRA_API_TOKEN,
      projects: e.JIRA_PROJECTS,
      caCertPath: e.JIRA_CA_CERT,
    },
    git: {
      kind: e.GIT_KIND,
      baseUrl: e.GIT_BASE_URL,
      token: e.GIT_TOKEN,
      repos: e.GIT_REPOS,
      caCertPath: e.GIT_CA_CERT,
    },
    matomo: { url: e.MATOMO_URL, username: e.MATOMO_USERNAME, password: e.MATOMO_PASSWORD },
    confluence: {
      deployment: e.CONFLUENCE_DEPLOYMENT,
      baseUrl: e.CONFLUENCE_BASE_URL,
      email: e.CONFLUENCE_EMAIL,
      token: e.CONFLUENCE_TOKEN,
      caCertPath: e.CONFLUENCE_CA_CERT,
    },
    exchange: { ewsUrl: e.EXCHANGE_EWS_URL, email: e.EXCHANGE_EMAIL },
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

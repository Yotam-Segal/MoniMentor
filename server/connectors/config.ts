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
  github: { token: true, repos: false, apiUrl: false, caCertPath: false },
  calendar: { url: true, caCertPath: false },
  microsoft: { clientId: true, refreshToken: true }, // set by the sign-in flow only
  matomo: { url: true, siteId: true, token: true, caCertPath: false },
  confluence: { deployment: false, baseUrl: true, email: false, token: true, caCertPath: false },
  gitlab: { baseUrl: false, token: true, repos: false, caCertPath: false },
  exchange: { ewsUrl: true, email: true, password: true, caCertPath: false },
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
    github: {
      token: e.GITHUB_TOKEN,
      repos: e.GITHUB_REPOS,
      apiUrl: e.GITHUB_API_URL,
      caCertPath: e.GITHUB_CA_CERT,
    },
    calendar: { url: e.OUTLOOK_ICS_URL, caCertPath: e.OUTLOOK_CA_CERT },
    matomo: {
      url: e.MATOMO_URL,
      siteId: e.MATOMO_SITE_ID,
      token: e.MATOMO_TOKEN,
      caCertPath: e.MATOMO_CA_CERT,
    },
    confluence: {
      deployment: e.CONFLUENCE_DEPLOYMENT,
      baseUrl: e.CONFLUENCE_BASE_URL,
      email: e.CONFLUENCE_EMAIL,
      token: e.CONFLUENCE_TOKEN,
      caCertPath: e.CONFLUENCE_CA_CERT,
    },
    gitlab: {
      baseUrl: e.GITLAB_BASE_URL,
      token: e.GITLAB_TOKEN,
      repos: e.GITLAB_REPOS,
      caCertPath: e.GITLAB_CA_CERT,
    },
    exchange: {
      ewsUrl: e.EXCHANGE_EWS_URL,
      email: e.EXCHANGE_EMAIL,
      password: e.EXCHANGE_PASSWORD,
      caCertPath: e.EXCHANGE_CA_CERT,
    },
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

// GitLab against a small fake server on this machine, and how its commits join the people of the app.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { git, ME_ID, team } from '@server/core/data.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import { buildDataset } from './build.ts';
import { fetchGitlab } from './gitlab.ts';
import { changeMode, connect, disconnectAll } from './sync.ts';

const daysAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
const project = (id: number, path: string, days = 1) => ({
  id,
  path_with_namespace: path,
  last_activity_at: daysAgo(days),
});
const commit = (id: string, author_name: string, author_email: string, more: object = {}) => ({
  id: id.repeat(10),
  message: `OPS-12 תיקון ${id}\n\nפירוט`,
  authored_date: daysAgo(2),
  author_name,
  author_email,
  parent_ids: ['p'],
  stats: { additions: 3, deletions: 1 },
  ...more,
});

const APP = project(1, 'team/sub/app');
const COMMITS = [
  commit('aaaa', 'יותם', 'ME@org.il'),
  commit('bbbb', 'דנה', 'dana@org.il'),
  commit('cccc', 'נעה', 'noa@org.il'),
  commit('dddd', 'דנה', 'dana@home.il', { authored_date: daysAgo(1) }),
  commit('eeee', 'דנה', 'dana@org.il', { parent_ids: ['p', 'q'] }),
];

let server: Server;
let base: string;
let requested: URL[];

function answer(url: URL): { status?: number; data?: unknown; next?: string } {
  const path = url.pathname.replace('/api/v4', '');
  const page = url.searchParams.get('page');
  if (path === '/user') return { data: { username: 'yotam', name: 'יותם', email: 'me@org.il' } };
  if (path === '/projects')
    return page === '1'
      ? { data: [APP, project(2, 'team/old', 200)], next: '2' }
      : { data: [project(3, 'team/empty'), project(4, 'team/closed')] };
  if (path === '/projects/team%2Fsub%2Fapp') return { data: APP };
  if (path === '/groups/team/projects') return { data: [APP, project(3, 'team/empty')] };
  if (path === '/projects/1/repository/commits') return { data: COMMITS };
  if (path === '/projects/4/repository/commits') return { status: 403 };
  if (path.endsWith('/diff')) return { data: [{}, {}] };
  return { status: 404 };
}

beforeEach(async () => {
  startClean();
  requested = [];
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '', base);
    requested.push(url);
    const valid = req.headers['private-token'] === 'good';
    const { status = 200, data = {}, next = '' } = valid ? answer(url) : { status: 401 };
    res.writeHead(status, { 'X-Next-Page': next }).end(JSON.stringify(data));
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  disconnectAll();
  server.close();
});

test('reads the active projects and their commits', async () => {
  const data = await fetchGitlab({ baseUrl: `${base}/`, token: 'good' });
  expect(data.repos).toEqual(['team/sub/app', 'team/empty', 'team/closed']);
  expect(data.skipped).toEqual(['team/closed (403)']);
  expect(data.commits.map(({ hash }) => hash)).toEqual([
    'ddddddd',
    'aaaaaaa',
    'bbbbbbb',
    'ccccccc',
  ]);
  expect(data.commits[1]).toMatchObject({
    repo: 'team/sub/app',
    message: 'OPS-12 תיקון aaaa',
    ticket: 'OPS-12',
    login: 'yotam',
    files: 2,
    additions: 3,
    deletions: 1,
  });
});

test('named projects and groups are read without repeating', async () => {
  const cfg = { baseUrl: base, token: 'good', projects: 'team/sub/app, team' };
  expect((await fetchGitlab(cfg)).repos).toEqual(['team/sub/app', 'team/empty']);
  expect(requested.some((url) => url.pathname === '/api/v4/projects')).toBe(false);
  await expectRefusal(() => fetchGitlab({ ...cfg, projects: 'nobody' }), 'בשם nobody');
});

test('a wrong token or address is explained', async () => {
  await expectRefusal(() => fetchGitlab({ baseUrl: base, token: 'bad' }), 'דחה את הטוקן');
  await expectRefusal(() => fetchGitlab({ baseUrl: 'http://gitlab.org.il', token: 'x' }), 'https');
});

test('authors with Hebrew names stay apart, and one person with two addresses is one', async () => {
  await connect('gitlab', { baseUrl: base, token: 'good' });
  changeMode('live');
  expect(git.repos).toContain('team/empty');
  const authorOf = (hash: string) => git.commits.find((c) => c.hash === hash)?.author;
  expect(authorOf('aaaaaaa')).toBe(ME_ID);
  expect(authorOf('bbbbbbb')).toBe(authorOf('ddddddd'));
  expect(authorOf('bbbbbbb')).not.toBe(authorOf('ccccccc'));
  expect(team.map(({ fullName }) => fullName).sort()).toEqual(['דנה', 'יותם', 'נעה']);
});

test('GitLab commits join the people Jira already knows, next to GitHub', async () => {
  const gitlab = await fetchGitlab({ baseUrl: base, token: 'good' });
  const jira = {
    me: 'yotam.s',
    people: [
      { accountId: 'yotam.s', name: 'יותם ס', email: null },
      { accountId: 'dana.l', name: 'דנה לוי', email: 'Dana@org.il' },
    ],
    sprints: [],
    tickets: [],
    projects: [],
  };
  const github = {
    me: { login: 'yo', name: 'Yo' },
    repos: ['yo/site'],
    skipped: [],
    commits: [{ ...gitlab.commits[0], hash: 'fff', login: 'yo', repo: 'yo/site' }],
  };
  const sources = { jira, github, gitlab, calendar: null, outlook: null };
  const { git: built } = buildDataset(sources, '2026-12-02');
  const authorOf = (hash: string) => built.commits.find((c) => c.hash === hash)?.author;
  expect(authorOf('aaaaaaa')).toBe('yotam-s');
  expect(authorOf('fff')).toBe('yotam-s');
  expect(authorOf('bbbbbbb')).toBe('dana-l');
  expect(built.repos).toHaveLength(4);
});

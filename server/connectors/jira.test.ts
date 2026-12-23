// Jira: the organization's own server (against a small fake one on this machine), and that the cloud still works.
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readLive } from '@server/core/data.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import { fetchJira, jiraClient } from './jira.ts';
import { addComment, createIssue, createOptions, updateIssue } from './jiraWrite.ts';
import {
  activateJira,
  changeMode,
  connect,
  connectionStatus,
  disconnect,
  disconnectAll,
} from './sync.ts';
import { setSignIn } from './windowsSignIn.ts';

type Received = {
  method: string;
  path: string;
  headers: IncomingMessage['headers'];
  body: { fields?: object } | null;
};

const DANA = { name: 'dana.levi', key: 'JIRAUSER1', displayName: 'דנה לוי', emailAddress: null };
const sprintText = (name: string, state: string) =>
  `com.atlassian.greenhopper.service.sprint.Sprint@1f[id=7,rapidViewId=3,state=${state},name=${name},startDate=2026-11-22T09:00:00.000+02:00,endDate=2026-12-06T09:00:00.000+02:00,completeDate=<null>,goal=<null>]`;
const issue = (number: number) => ({
  key: `OPS-${number}`,
  fields: {
    summary: `משימה ${number}`,
    description: 'שורה ראשונה\nשורה שנייה',
    assignee: DANA,
    issuetype: { name: 'Task' },
    status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
    created: '2026-11-20T10:00:00.000+0200',
    project: { key: 'OPS' },
    customfield_1: [sprintText('Sprint 1', 'CLOSED'), sprintText('Sprint 2, המשך', 'ACTIVE')],
    customfield_2: 5,
  },
});
const ISSUES = Array.from({ length: 130 }, (_, index) => issue(index + 1));

let server: Server;
let base: string;
let received: Received[];
let validCookie: string;
let signIns: number;

function answer({ method, path }: Received): unknown {
  const url = new URL(path, base);
  const route = `${method} ${url.pathname.replace('/jira/rest/api/2', '')}`;
  const startAt = Number(url.searchParams.get('startAt') ?? 0);
  if (route === 'GET /myself') return DANA;
  if (route === 'GET /field')
    return [
      { id: 'customfield_1', name: 'Sprint', schema: { custom: 'com.pyxis:gh-sprint' } },
      { id: 'customfield_2', name: 'Story Points' },
    ];
  if (route === 'GET /search')
    return { total: ISSUES.length, issues: ISSUES.slice(startAt, startAt + 100) };
  if (route === 'GET /project/OPS') return { key: 'OPS', name: 'תפעול', lead: DANA };
  if (route === 'GET /issue/createmeta/OPS/issuetypes')
    return { values: [{ id: '3', name: 'Task', subtask: false }] };
  if (route === 'GET /user/assignable/search')
    return startAt
      ? [DANA]
      : Array.from({ length: 100 }, (_, i) => ({ name: `u${i}`, displayName: `עובד ${i}` }));
  if (route === 'POST /issue') return { key: 'OPS-1' };
  if (route === 'GET /issue/OPS-1') return ISSUES[0];
  return {};
}

beforeEach(async () => {
  startClean();
  received = [];
  signIns = 0;
  validCookie = 'JSESSIONID=1';
  setSignIn(async () => {
    signIns += 1;
    return validCookie;
  });
  server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const { method = '', url: path = '', headers } = req;
    const request = { method, path, headers, body: text ? JSON.parse(text) : null };
    received.push(request);
    if (headers.cookie !== validCookie && headers.authorization !== 'Bearer good') {
      res.writeHead(302, { Location: '/login.jsp' }).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer(request)));
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  // Under a path, as many organizations have it.
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/jira`;
});

afterEach(() => {
  disconnectAll();
  vi.unstubAllGlobals();
  server.close();
});

const sent = (method: string) => received.filter((r) => r.method === method);

test('an organizational Jira is read with the Windows session', async () => {
  const data = await fetchJira({ baseUrl: base, projects: 'OPS' });

  expect(signIns).toBe(1);
  expect(data.me).toBe('dana.levi');
  expect(data.tickets).toHaveLength(130);
  expect(data.tickets[0]).toMatchObject({
    assignee: 'dana.levi',
    description: 'שורה ראשונה\nשורה שנייה',
    points: 5,
    sprint: 'Sprint 2, המשך',
    status: 'In Progress',
  });
  expect(data.sprints).toEqual([
    { name: 'Sprint 1', start: '2026-11-22', end: '2026-12-06', state: 'completed' },
    { name: 'Sprint 2, המשך', start: '2026-11-22', end: '2026-12-06', state: 'active' },
  ]);
  expect(data.projects[0]).toMatchObject({ id: 'OPS', ownerId: 'dana.levi' });
});

test('a personal token is used instead of the Windows user', async () => {
  await jiraClient({ baseUrl: base, token: 'good' }).get('/myself');
  expect(signIns).toBe(0);
  expect(received[0].headers.authorization).toBe('Bearer good');
  await expectRefusal(
    () => jiraClient({ baseUrl: base, token: 'bad' }).get('/myself'),
    'דחה את הטוקן'
  );
});

test('an organizational Jira needs project keys', () =>
  expectRefusal(() => fetchJira({ baseUrl: base }), 'לפחות מפתח ספרינט אחד'));

test('a session that ended is renewed; reading goes on, a change is not repeated', async () => {
  const client = jiraClient({ baseUrl: base });
  await client.get('/myself');
  validCookie = 'JSESSIONID=2';
  expect(await client.get('/myself')).toEqual(DANA);
  expect(signIns).toBe(2);

  validCookie = 'JSESSIONID=3';
  await expectRefusal(() => client.request('POST', '/issue', { fields: {} }), 'השינוי לא נשמר');
  expect(sent('POST')).toHaveLength(1);
  expect(await client.request('POST', '/issue', { fields: {} })).toEqual({ key: 'OPS-1' });
});

test('a session Jira never accepts ends with an error, not a loop', async () => {
  setSignIn(async () => 'JSESSIONID=wrong');
  await expectRefusal(() => jiraClient({ baseUrl: base }).get('/myself'), 'משתמש ה-Windows');
  expect(received).toHaveLength(2);
});

test('changes are written with user names and plain text', async () => {
  await connect('jira', { baseUrl: base, projects: 'OPS' });
  changeMode('live');

  const { people } = await createOptions('OPS');
  expect(people.at(-1)).toEqual({ accountId: 'dana.levi', name: 'דנה לוי' });

  const made = await createIssue({
    project: 'OPS',
    type: '3',
    summary: 'חדשה',
    description: 'א\nב',
    assignee: 'dana.levi',
  });
  expect(made).toEqual({ key: 'OPS-1' });
  expect(sent('POST')[0].headers['x-atlassian-token']).toBe('no-check');
  expect(sent('POST')[0].body.fields).toEqual({
    summary: 'חדשה',
    description: 'א\nב',
    assignee: { name: 'dana.levi' },
    project: { key: 'OPS' },
    issuetype: { id: '3' },
  });

  await updateIssue('OPS-1', { assignee: '' });
  expect(sent('PUT')[0].body.fields).toEqual({ assignee: null });
  await addComment('OPS-1', 'תגובה');
  expect(sent('POST')[1].body).toEqual({ body: 'תגובה' });
  expect(readLive('jira').data.people).toHaveLength(1);
});

test('Jira Cloud still uses its own API, e-mail and token', async () => {
  const cloudFetch = vi.fn(async (_url: string, _init: RequestInit) => new Response('{"ok":true}'));
  vi.stubGlobal('fetch', cloudFetch);
  const cloud = { baseUrl: 'https://team.atlassian.net/jira/x', email: 'a@b.c', token: 't' };
  expect(await jiraClient(cloud).get('/myself')).toEqual({ ok: true });
  const [url, init] = cloudFetch.mock.calls[0];
  expect(url).toBe('https://team.atlassian.net/rest/api/3/myself');
  expect(init.headers).toMatchObject({
    Authorization: `Basic ${Buffer.from('a@b.c:t').toString('base64')}`,
  });
  await expectRefusal(() => jiraClient({ ...cloud, email: '' }), 'צריך אימייל');
});

test('both kinds of Jira are saved, and the user moves between them', async () => {
  const cloud = { baseUrl: 'https://org.atlassian.net', email: 'me@org.il', token: 'secret' };
  let reachable = true;
  const cloudAnswers: Record<string, unknown> = {
    myself: { accountId: 'c1', displayName: 'Me' },
    field: [],
  };
  vi.stubGlobal('fetch', async (url: string) => {
    if (!reachable) throw new TypeError('fetch failed');
    const [, path] = /\/rest\/api\/3\/([^?]*)/.exec(url) ?? [];
    return Response.json(cloudAnswers[path] ?? { issues: [], values: [], isLast: true });
  });
  const taskCount = () => readLive('jira').data.tickets.length;

  await connect('jira', { baseUrl: base, projects: 'OPS' });
  changeMode('live');
  await expectRefusal(() => activateJira('cloud'), 'קודם צריך להתחבר');
  await connect('jira', cloud);
  expect(connectionStatus().jiraKinds.active).toBe('cloud');
  expect(connectionStatus().jiraKinds.saved.sort()).toEqual(['cloud', 'organization']);
  expect(taskCount()).toBe(0);
  // A change prepared before the move does not reach the other Jira.
  await expectRefusal(() => addComment('OPS-1', 'x'), 'לא נמצאת', 404);

  await activateJira('organization');
  expect(connectionStatus().jiraKinds.active).toBe('organization');
  expect(taskCount()).toBe(ISSUES.length);

  // One that cannot be reached does not take the place of the one that works.
  reachable = false;
  await expectRefusal(() => activateJira('cloud'), 'לא ניתן להגיע ל-Jira Cloud');
  expect(connectionStatus().jiraKinds.active).toBe('organization');
  expect(taskCount()).toBe(ISSUES.length);

  // Disconnecting removes only the one in use.
  reachable = true;
  const status = await disconnect('jira');
  expect(status.jiraKinds).toEqual({ active: 'cloud', saved: ['cloud'] });
  expect((await disconnect('jira')).jiraKinds).toEqual({ active: null, saved: [] });
  expect(readLive('connections')).toEqual({});
});

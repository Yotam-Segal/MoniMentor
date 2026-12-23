// Matomo against a small fake Reporting API on this machine: the login exchange, the chosen site and its 30-day summary.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { expectRefusal, startClean } from '@server/testing.ts';
import { fetchMatomo } from './matomo.ts';

let server: Server;
let base: string;

function answer(params: URLSearchParams): unknown {
  const method = params.get('method');
  if (method === 'UsersManager.createAppSpecificTokenAuth')
    return params.get('passwordConfirmation') === 'secret'
      ? { value: 'TOKEN' }
      : { result: 'error', message: 'wrong password' };
  if (params.get('token_auth') !== 'TOKEN') return { result: 'error', message: 'bad token' };
  if (method === 'SitesManager.getSitesWithAtLeastViewAccess')
    return [
      { idsite: 3, name: 'האתר' },
      { idsite: 4, name: 'שני' },
    ];
  if (method === 'VisitsSummary.get')
    return { nb_visits: 120, nb_uniq_visitors: 80, nb_actions: 300, nb_pageviews: 250 };
  return {};
}

beforeEach(async () => {
  startClean();
  server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    res
      .writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify(answer(new URLSearchParams(text))));
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => server.close());

test('reads the first site’s last-30-days summary', async () => {
  const data = await fetchMatomo({ url: `${base}/`, username: 'me', password: 'secret' });
  expect(data).toMatchObject({
    site: 'האתר',
    sites: 2,
    visits: 120,
    uniqueVisitors: 80,
    actions: 300,
    pageviews: 250,
  });
});

test('a wrong password is explained', () =>
  expectRefusal(
    () => fetchMatomo({ url: base, username: 'me', password: 'bad' }),
    'שם המשתמש או הסיסמה'
  ));

test('only https outside localhost', () =>
  expectRefusal(
    () => fetchMatomo({ url: 'http://matomo.org.il', username: 'a', password: 'b' }),
    'https'
  ));

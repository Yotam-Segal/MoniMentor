// Confluence against a small fake server on this machine: the Windows session, a personal token, and the spaces it lists.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { expectRefusal, startClean } from '@server/testing.ts';
import { fetchConfluence } from './confluence.ts';
import { setSignIn } from './windowsSignIn.ts';

let server: Server;
let base: string;
let validCookie: string;

const SPACES = [{ key: 'OPS', name: 'תפעול' }, { key: 'DEV', name: 'פיתוח' }, { key: 'HR' }];

beforeEach(async () => {
  startClean();
  validCookie = 'JSESSIONID=1';
  setSignIn(async () => validCookie);
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '', base);
    if (req.headers.cookie !== validCookie && req.headers.authorization !== 'Bearer good') {
      res.writeHead(302, { Location: '/login.action' }).end();
      return;
    }
    const start = Number(url.searchParams.get('start') ?? 0);
    res
      .writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ results: SPACES.slice(start, start + 50) }));
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => server.close());

test('lists the spaces with the Windows session, by name or key', async () => {
  const data = await fetchConfluence({ baseUrl: `${base}/` });
  expect(data.spaces).toEqual(['תפעול', 'פיתוח', 'HR']);
});

test('a personal token is used instead of the Windows user', async () => {
  expect((await fetchConfluence({ baseUrl: base, token: 'good' })).spaces).toContain('תפעול');
});

test('a sign-in Confluence never accepts ends with an error', async () => {
  setSignIn(async () => 'JSESSIONID=wrong');
  await expectRefusal(() => fetchConfluence({ baseUrl: base }), 'משתמש ה-Windows');
});

test('a wrong personal token is explained', () =>
  expectRefusal(() => fetchConfluence({ baseUrl: base, token: 'bad' }), 'דחה את הטוקן'));

test('only https outside localhost', () =>
  expectRefusal(() => fetchConfluence({ baseUrl: 'http://confluence.org.il' }), 'https'));

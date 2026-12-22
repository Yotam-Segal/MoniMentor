// What a route answers for a result, a broken rule and an unexpected error.
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { UpstreamError, need } from './errors.ts';
import { queryText, route } from './http.ts';

let server: Server;
const answer = async (path: string) => {
  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`);
  return { status: res.status, body: await res.json() };
};
const fail = (error: Error) => () => {
  throw error;
};

beforeAll(async () => {
  const app = express();
  const add = (path: string, handler: Parameters<typeof route>[0]) => app.get(path, route(handler));
  add('/result', async () => ({ a: 1 }));
  add('/nothing', () => {});
  add('/refused', () => need(false, 'אסור'));
  add('/missing', () => need(null, 'לא נמצא', 404));
  add('/crash', fail(new Error('secret detail')));
  add('/jira-refused', fail(new UpstreamError('no permission', 403)));
  add('/jira-down', fail(new UpstreamError('unavailable', 503)));
  add('/query', (req) => ({ q: queryText(req, 'q') ?? null }));
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
});
afterAll(() => void server.close());

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

test('answers with the result, or ok when there is none', async () => {
  expect(await answer('/result')).toEqual({ status: 200, body: { a: 1 } });
  expect(await answer('/nothing')).toEqual({ status: 200, body: { ok: true } });
});

test('a broken rule answers with its message and status, and is not logged', async () => {
  expect(await answer('/refused')).toEqual({ status: 400, body: { error: 'אסור' } });
  expect(await answer('/missing')).toEqual({ status: 404, body: { error: 'לא נמצא' } });
  expect(console.error).not.toHaveBeenCalled();
});

test('an unexpected error is logged, and its text stays on the server', async () => {
  expect(await answer('/crash')).toEqual({ status: 500, body: { error: 'אירעה שגיאה בשרת' } });
  expect(console.error).toHaveBeenCalledOnce();
});

test('another service refusing is a 400, and failing is a 502 that is logged', async () => {
  expect((await answer('/jira-refused')).status).toBe(400);
  expect(console.error).not.toHaveBeenCalled();
  expect((await answer('/jira-down')).status).toBe(502);
  expect(console.error).toHaveBeenCalledOnce();
});

test('a repeated query value is ignored', async () => {
  expect((await answer('/query?q=a')).body).toEqual({ q: 'a' });
  expect((await answer('/query?q=a&q=b')).body).toEqual({ q: null });
});

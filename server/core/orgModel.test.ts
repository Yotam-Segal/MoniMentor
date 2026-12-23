// The organization's own model, against a small fake OpenAI-compatible server on this machine.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { disconnectAll } from '@server/connectors/sync.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import {
  changeModel,
  complete,
  llmReady,
  modelStatus,
  readPdf,
  requireLlm,
  runTools,
  streamText,
} from './llm.ts';
import { deleteLive } from './data.ts';
import { inputProblem, setFetchKey, withoutReasoning } from './orgModel.ts';
import { askStructured, list, object, str } from './structured.ts';

type Sent = { key: string; path: string; body: { messages: Record<string, unknown>[] } & object };
type Reply = { status: number; body: string; type?: string };

const event = (delta: object, finish_reason: string | null = null) =>
  `data: ${JSON.stringify({ choices: [{ delta, finish_reason }] })}\n\n`;
const DONE = 'data: [DONE]\n\n';
const says = (...pieces: string[]): Reply => ({
  status: 200,
  body: pieces.map((content) => event({ content })).join('') + event({}, 'stop') + DONE,
});
const calls = (name: string, input: string): Reply => ({
  status: 200,
  body:
    event({ tool_calls: [{ index: 0, id: 'c1', function: { name, arguments: '' } }] }) +
    event({ tool_calls: [{ index: 0, function: { arguments: input.slice(0, 5) } }] }) +
    event({ tool_calls: [{ index: 0, function: { arguments: input.slice(5) } }] }) +
    event({}, 'tool_calls') +
    DONE,
});

let server: Server;
let sent: Sent[];
let replies: Reply[];
let validKey: string;

beforeEach(async () => {
  startClean();
  sent = [];
  replies = [];
  validKey = 'key-1';
  server = createServer(async (req, res) => {
    const pieces: Buffer[] = [];
    for await (const piece of req) pieces.push(piece);
    const key = String(req.headers.authorization).replace('Bearer ', '');
    sent.push({ key, path: req.url ?? '', body: JSON.parse(Buffer.concat(pieces).toString()) });
    if (key !== validKey) return void res.writeHead(401).end('{}');
    const reply = replies.shift() ?? says('אין תשובה מוכנה');
    res.writeHead(reply.status, { 'Content-Type': reply.type ?? 'text/event-stream' });
    // Byte by byte in the middle of letters, as a network may do.
    const bytes = Buffer.from(reply.body);
    for (let at = 0; at < bytes.length; at += 7) res.write(bytes.subarray(at, at + 7));
    res.end();
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  vi.stubEnv('LLM_BASE_URL', `http://127.0.0.1:${(server.address() as AddressInfo).port}/openai/`);
  vi.stubEnv('LLM_MODEL', 'gemma');
  vi.stubEnv('LLM_API_KEY', 'key-1');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  deleteLive('model');
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  server.close();
});

const ask = () => complete({ system: 'מערכת', prompt: 'שאלה' });

test('the chat is streamed, without the thinking before the answer', async () => {
  replies = [says('<thi', 'nk>הרהור', '</think>\n\nשלום', ' עולם')];
  const pieces: string[] = [];
  await streamText({
    system: 'מערכת',
    messages: [
      { role: 'user', content: 'א' },
      { role: 'user', content: 'ב' },
    ],
    onText: (text) => pieces.push(text),
    signal: new AbortController().signal,
  });
  expect(pieces).toEqual(['שלום', ' עולם']);
  expect(sent[0].path).toBe('/openai/chat/completions');
  expect(sent[0].body).toMatchObject({
    model: 'gemma',
    messages: [
      { role: 'system', content: 'מערכת' },
      { role: 'user', content: 'א\n\nב' },
    ],
  });
});

test('once an address is set nothing goes to Claude, even without a model name', async () => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'test');
  vi.stubEnv('LLM_MODEL', '');
  expect(llmReady()).toBe(false);
  await expectRefusal(requireLlm, 'שם המודל');
  await expectRefusal(ask, 'שם המודל');
  await expectRefusal(() => readPdf(Buffer.from('')), 'לא קורא PDF');
});

test('tools run, and a wrong input goes back to the model to fix', async () => {
  const tools = [
    {
      name: 'add_task',
      description: 'Adds',
      strict: true,
      input_schema: object({ title: str('t') }),
    },
  ];
  replies = [
    calls('add_task', '{"name":"x"}'),
    calls('add_task', '{"title":"משימה"}'),
    says('נוסף'),
  ];
  const execute = vi.fn((_name: string, _input: object) => 'ok');
  const messages = [{ role: 'user', content: 'תוסיף' }];
  expect(await runTools({ system: 's', tools, messages, execute })).toBe('נוסף');
  expect(execute.mock.calls).toEqual([['add_task', { title: 'משימה' }]]);
  expect(sent[1].body.messages.at(-1)).toMatchObject({
    role: 'tool',
    tool_call_id: 'c1',
    content: 'Error: input.title is missing',
  });
});

test('a structured answer', async () => {
  replies = [calls('answer', '{"tasks":["א","ב"]}'), says('ok')];
  const { result } = await askStructured<{ tasks: string[] }>({
    name: 'answer',
    description: 'd',
    schema: object({ tasks: list(str('t'), 'l') }),
    system: 's',
    content: 'c',
  });
  expect(result).toEqual({ tasks: ['א', 'ב'] });
});

test('without a key the Windows user is used; a replaced key is read again once', async () => {
  vi.stubEnv('LLM_API_KEY', '');
  const fetchKey = vi.fn(async (_settings: object) => validKey);
  setFetchKey(fetchKey);
  replies = [says('1'), says('2')];
  expect(await ask()).toBe('1');
  validKey = 'key-2';
  expect(await ask()).toBe('2');
  expect(fetchKey).toHaveBeenCalledTimes(2);
  expect(sent.map(({ key }) => key)).toEqual(['key-1', 'key-1', 'key-2']);

  validKey = 'nobody has it';
  setFetchKey(async () => 'wrong');
  await expectRefusal(ask, 'דחה את מפתח');
  expect(sent).toHaveLength(5);
});

test('errors are explained, and an answer that stopped in the middle is not shown as whole', async () => {
  replies = [
    { status: 404, body: '{"error":{"message":"Model not found"}}' },
    { status: 400, body: '{"error":{"message":"maximum context length is 8192"}}' },
    { status: 200, body: event({ content: 'חצי' }) },
  ];
  await expectRefusal(ask, 'שם המודל');
  await expectRefusal(ask, 'יותר מדי מידע');
  await expectRefusal(ask, 'הפסיק באמצע', 502);
});

test('the model is chosen in the settings, and the choice wins over .env', async () => {
  const baseUrl = process.env.LLM_BASE_URL;
  vi.stubEnv('LLM_BASE_URL', '');
  vi.stubEnv('LLM_API_KEY', '');
  vi.stubEnv('ANTHROPIC_API_KEY', 'claude-key');
  expect(modelStatus()).toMatchObject({ provider: 'claude', ready: true });

  const change = { provider: 'organization', baseUrl, model: 'qwen', signIn: 'key' } as const;
  await expectRefusal(() => changeModel(change), 'צריך מפתח');
  await expectRefusal(() => changeModel({ ...change, apiKey: 'wrong' }), 'דחה את מפתח');
  expect(modelStatus().provider).toBe('claude');

  const status = await changeModel({ ...change, apiKey: 'key-1' });
  expect(status).toMatchObject({
    provider: 'organization',
    ready: true,
    organization: { model: 'qwen', hasKey: true },
  });
  expect(JSON.stringify(status)).not.toContain('key-1');
  replies = [says('שלום')];
  expect(await ask()).toBe('שלום');
  expect(sent.at(-1)).toMatchObject({ key: 'key-1', body: { model: 'qwen' } });

  // Disconnecting from everything deletes the key, and does not move the user back to Claude.
  const claudeBefore = modelStatus().claude;
  disconnectAll();
  expect(modelStatus()).toMatchObject({
    provider: 'organization',
    ready: false,
    claude: claudeBefore,
    organization: { hasKey: false },
  });
  await expectRefusal(ask, 'מפתח');
  await changeModel({ ...change, apiKey: 'key-1' });

  // An empty key keeps the saved one, but only for the same server.
  expect((await changeModel({ ...change, model: 'gemma' })).organization.model).toBe('gemma');
  const elsewhere = { ...change, baseUrl: 'https://other.example.internal/v1' };
  await expectRefusal(() => changeModel(elsewhere), 'צריך מפתח');
});

test('a web page in place of the model is a wrong address', async () => {
  replies = [{ status: 200, body: '<!doctype html><title>Open WebUI</title>', type: 'text/html' }];
  await expectRefusal(ask, 'דף אינטרנט', 502);
});

test('an open address is allowed only when there is nothing to sign in with', async () => {
  const change = {
    provider: 'organization',
    baseUrl: 'http://models.org.il/v1',
    model: 'm',
  } as const;
  await expectRefusal(() => changeModel({ ...change, signIn: 'windows' }), 'https');
  await expectRefusal(() => changeModel({ ...change, signIn: 'key', apiKey: 'k' }), 'https');
});

test('small checks: thinking blocks and tool inputs', () => {
  expect(withoutReasoning('<', false)).toBe('');
  expect(withoutReasoning('<', true)).toBe('<');
  expect(withoutReasoning('a <think> b', false)).toBe('a <think> b');
  const schema = object({
    kind: { type: 'string', enum: ['x', 'y'] },
    points: { type: 'integer' },
  });
  expect(inputProblem(schema, { kind: 'x', points: 3 })).toBeNull();
  expect(inputProblem(schema, { kind: 'z', points: 3 })).toContain('one of');
  expect(inputProblem(schema, { kind: 'x', points: 1.5 })).toContain('integer');
});

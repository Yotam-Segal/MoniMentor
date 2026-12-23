// The organization's own model, for a closed network: any server with an OpenAI-compatible API, such as Open WebUI.
// Used only through llm.ts.
import { AppError, UpstreamError } from './errors.ts';
import { readModelSettings, type OrgModelSettings } from './modelSettings.ts';
import { orgFetch, type OrgResponse } from './orgHttp.ts';
import { signInWithWindows } from './windowsAuth.ts';

// A model of the organization may think for a long time before its first word.
const SILENCE_MS = 300000;

type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };
type Message = {
  role: string;
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
};
type Tool = { name: string; description: string; input_schema: Schema };
type Schema = {
  type?: string;
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, Schema>;
  items?: Schema;
};
type Chunk = {
  error?: { message?: string } | string;
  choices?: {
    delta?: {
      content?: string | null;
      tool_calls?: {
        index?: number;
        id?: string;
        function?: { name?: string; arguments?: string };
      }[];
    };
    finish_reason?: string | null;
  }[];
};
type Answer = { text: string; calls: ToolCall[]; cutOff: boolean };

// ---- The key: from the settings, or the user's own key in Open WebUI, read with the Windows user. ----

export type FetchKey = (settings: OrgModelSettings) => Promise<string>;

// "open-webui.example.internal" -> ".example.internal", where the organization's sign-in server usually is.
const domainOf = (host: string) => {
  const labels = host.split('.');
  return labels.length >= 3 && !/^[\d.]+$/.test(host) ? [`.${labels.slice(1).join('.')}`] : [];
};

const KEY_PROBLEMS: Record<number, string> = {
  403: 'Open WebUI לא מאפשר למשתמש שלכם מפתחות API. פנו למנהלי המערכת',
  404: 'אין לכם עדיין מפתח API ב-Open WebUI. צרו אותו שם (הגדרות ← חשבון ← מפתחות API) ונסו שוב',
};

const fetchOpenWebUiKey: FetchKey = async ({ baseUrl, ssoHosts }) => {
  const { protocol, hostname, origin } = new URL(baseUrl);
  if (protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(hostname))
    throw new AppError('התחברות למודל עם משתמש Windows אפשרית רק ב-https');
  const keyUrl = `${origin}/api/v1/auths/api_key`;
  const extra = ssoHosts.split(',').map((host) => host.trim());
  const cookie = await signInWithWindows({
    startUrl: `${origin}/oauth/oidc/login`,
    cookiesFor: keyUrl,
    hosts: [...domainOf(hostname), ...extra.filter(Boolean)],
  });
  const { status, text } = await orgFetch(keyUrl, {
    headers: { Accept: 'application/json', Cookie: cookie },
  });
  let key: unknown;
  try {
    key = status === 200 && JSON.parse(text).api_key;
  } catch {
    /* not JSON: handled as a missing key, without logging what may hold a secret */
  }
  if (typeof key !== 'string' || !key.trim())
    throw new AppError(KEY_PROBLEMS[status] ?? 'לא הצלחתי לקבל מפתח API מ-Open WebUI', 502);
  return key.trim();
};

let fetchKey = fetchOpenWebUiKey;
// By the server's address.
const userKeys = new Map<string, Promise<string>>();

/** For the tests: replaces the real sign-in and forgets the keys. */
export function setFetchKey(replacement: FetchKey): void {
  fetchKey = replacement;
  userKeys.clear();
}

// Kept in memory only. Requests that come together share one sign-in, and a failed one is tried again next time.
function signedInKey(settings: OrgModelSettings): Promise<string> {
  const { baseUrl } = settings;
  let key = userKeys.get(baseUrl);
  if (!key) {
    key = fetchKey(settings).catch((err) => {
      userKeys.delete(baseUrl);
      const text = `ההתחברות למודל נכשלה: ${err.message}. אפשר לבחור בהגדרות התחברות עם מפתח API`;
      throw new AppError(text, 502, { cause: err });
    });
    userKeys.set(baseUrl, key);
  }
  return key;
}

// ---- One request ----

function refusal({ status, text }: OrgResponse): AppError {
  console.error('[model]', status, text.slice(0, 500));
  if (status === 401 || status === 403)
    return new UpstreamError('המודל דחה את מפתח ה-API. בדקו אותו בהגדרות', status);
  if (/model/i.test(text) && /not.?found|does not exist/i.test(text))
    return new UpstreamError('המודל לא נמצא בשרת. בדקו את שם המודל בהגדרות', status);
  if (status === 404 || (status >= 300 && status < 400))
    return new UpstreamError('כתובת המודל לא נכונה. בדקו אותה בהגדרות', status);
  if (status === 413 || (status === 400 && /context|too long|maximum.*tokens/i.test(text)))
    return new UpstreamError('יש יותר מדי מידע בבקשה בשביל המודל. נסו בקשה ממוקדת יותר', status);
  if (status === 429 || status >= 500)
    return new UpstreamError('המודל עמוס או לא זמין כרגע. נסו שוב בעוד רגע', status);
  return new UpstreamError('המודל החזיר שגיאה. נסו שוב', status);
}

const REASONING = [
  ...['think', 'thinking', 'reasoning'].map((tag) => [`<${tag}>`, `</${tag}>`]),
  ['<|channel>thought', '<channel|>'],
  ['<|channel|>analysis', '<|end|>'],
];

/** The answer without the thinking some models write before it. Empty while it is not clear yet which one this is. */
export function withoutReasoning(raw: string, finished: boolean): string {
  const lead = raw.trimStart();
  const block = REASONING.find(([opening]) => lead.startsWith(opening));
  if (block) {
    const end = lead.indexOf(block[1]);
    return end < 0 ? '' : lead.slice(end + block[1].length).trimStart();
  }
  const undecided = !finished && REASONING.some(([opening]) => opening.startsWith(lead));
  return undecided ? '' : raw;
}

// Chat templates of open models want the users and the assistant to take turns.
const takingTurns = (messages: Message[]) =>
  messages.reduce<Message[]>((turns, message) => {
    const last = turns.at(-1);
    if (last?.role === 'user' && message.role === 'user')
      turns[turns.length - 1] = { ...last, content: `${last.content}\n\n${message.content}` };
    else turns.push(message);
    return turns;
  }, []);

type Request = {
  system: string;
  messages: Message[];
  tools?: Tool[];
  onText?: (text: string) => void;
  signal?: AbortSignal;
  /** Settings to try before they are saved. */
  settings?: OrgModelSettings;
};

// The answer is always streamed, so that a gateway on the way does not give up on a slow model.
async function ask({
  system,
  messages,
  tools,
  onText,
  signal,
  settings = readModelSettings().organization,
}: Request): Promise<Answer> {
  const body = JSON.stringify({
    model: settings.model,
    stream: true,
    temperature: 0.2,
    messages: [{ role: 'system', content: system }, ...takingTurns(messages)],
    ...(tools && {
      tools: tools.map(({ name, description, input_schema }) => ({
        type: 'function',
        function: { name, description, parameters: input_schema },
      })),
      tool_choice: 'auto',
    }),
  });

  let raw = '';
  let handedOver = 0;
  let finish: string | null = null;
  let failed: string | null = null;
  const calls = new Map<number, ToolCall>();
  const handOver = (finished: boolean) => {
    const text = withoutReasoning(raw, finished);
    if (text.length > handedOver) onText?.(text.slice(handedOver));
    handedOver = Math.max(handedOver, text.length);
    return text;
  };
  const readLine = (line: string) => {
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (data === '[DONE]') {
      finish ??= 'stop';
      return;
    }
    let chunk: Chunk;
    try {
      chunk = JSON.parse(data);
    } catch {
      return;
    }
    if (chunk.error)
      failed = typeof chunk.error === 'string' ? chunk.error : (chunk.error.message ?? 'error');
    const choice = chunk.choices?.[0];
    if (choice?.delta?.content) {
      raw += choice.delta.content;
      handOver(false);
    }
    // A call arrives in pieces: its name first, then its input bit by bit.
    for (const piece of choice?.delta?.tool_calls ?? []) {
      const index = piece.index ?? 0;
      const call: ToolCall = calls.get(index) ?? {
        id: '',
        type: 'function',
        function: { name: '', arguments: '' },
      };
      call.id ||= piece.id ?? '';
      call.function.name ||= piece.function?.name ?? '';
      call.function.arguments += piece.function?.arguments ?? '';
      calls.set(index, call);
    }
    if (choice?.finish_reason) finish = choice.finish_reason.toLowerCase();
  };

  const send = async (key: string) => {
    let rest = '';
    const response = await orgFetch(`${settings.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        ...(key && { Authorization: `Bearer ${key}` }),
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body,
      signal,
      silenceMs: SILENCE_MS,
      onText: (piece) => {
        const lines = (rest + piece).split('\n');
        rest = lines.pop() ?? '';
        lines.forEach((line) => readLine(line.trim()));
      },
    });
    readLine(rest.trim());
    return response;
  };

  const windows = settings.signIn === 'windows';
  let response = await send(windows ? await signedInKey(settings) : settings.apiKey);
  if (response.status === 401 && windows) {
    // The key was replaced in Open WebUI: read it again, once.
    userKeys.delete(settings.baseUrl);
    response = await send(await signedInKey(settings));
  }
  if (response.status < 200 || response.status >= 300) throw refusal(response);
  // A web page instead of an answer: Open WebUI shows one for any address it does not know.
  if (!finish && /text\/html/.test(String(response.headers['content-type'] ?? '')))
    throw new AppError('בכתובת הזאת יש דף אינטרנט ולא מודל. בדקו את כתובת המודל בהגדרות', 502);
  if (failed || !finish) {
    console.error('[model]', failed ?? 'the answer stopped in the middle');
    throw new AppError('המודל הפסיק באמצע התשובה. נסו שוב', 502);
  }
  return {
    text: handOver(true).trim(),
    calls: [...calls.values()].map((call, index) => ({ ...call, id: call.id || `call_${index}` })),
    cutOff: ['length', 'max_tokens'].includes(finish),
  };
}

// ---- What llm.ts offers ----

/** Forgets the keys that were read with the Windows user. */
export const forgetUserKeys = (): void => userKeys.clear();

/** Fails, with the reason, unless a model answers with these settings. */
export async function check(settings: OrgModelSettings): Promise<void> {
  await ask({
    system: 'This is a connection check.',
    messages: [{ role: 'user', content: 'Reply with the word OK.' }],
    settings,
  });
}

/** An answer in text, handed over while it is being written. */
export async function streamText(
  request: Required<Pick<Request, 'system' | 'messages' | 'onText' | 'signal'>>
): Promise<void> {
  await ask(request);
}

/** One answer to one prompt. */
export async function complete({
  system,
  prompt,
}: {
  system: string;
  prompt: string;
}): Promise<string> {
  return (await ask({ system, messages: [{ role: 'user', content: prompt }] })).text;
}

/** What is wrong with a tool's input, or null. Unlike Claude, these models are not held to the schema. */
export function inputProblem(schema: Schema, value: unknown, path = 'input'): string | null {
  const kind = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  const fits =
    !schema.type ||
    schema.type === kind ||
    (kind === 'number' && (schema.type === 'integer' ? Number.isInteger(value) : false));
  if (!fits) return `${path} must be of type ${schema.type}`;
  if (schema.enum && !schema.enum.includes(value))
    return `${path} must be one of: ${schema.enum.join(', ')}`;
  if (kind === 'object') {
    const fields = value as Record<string, unknown>;
    const missing = schema.required?.find((name) => fields[name] === undefined);
    if (missing) return `${path}.${missing} is missing`;
    for (const [name, field] of Object.entries(schema.properties ?? {})) {
      const problem =
        fields[name] === undefined ? null : inputProblem(field, fields[name], `${path}.${name}`);
      if (problem) return problem;
    }
  }
  if (Array.isArray(value) && schema.items)
    for (const [index, item] of value.entries()) {
      const problem = inputProblem(schema.items, item, `${path}[${index}]`);
      if (problem) return problem;
    }
  return null;
}

function readInput(tool: Tool | undefined, call: ToolCall): unknown {
  if (!tool) throw new Error(`There is no tool named "${call.function.name}"`);
  let input: unknown;
  try {
    input = JSON.parse(call.function.arguments || '{}');
  } catch {
    throw new Error('The input is not valid JSON');
  }
  const problem = inputProblem(tool.input_schema, input);
  if (problem) throw new Error(problem);
  return input;
}

type ToolsRequest = {
  system: string;
  tools: Tool[];
  messages: Message[];
  execute: (name: string, input: any) => unknown;
  maxRounds: number;
};

/** Runs the tools the model asks for until it answers in text. */
export async function runTools({
  system,
  tools,
  messages,
  execute,
  maxRounds,
}: ToolsRequest): Promise<string> {
  const conversation = [...messages];
  const said: string[] = [];
  for (let round = 0; round < maxRounds; round++) {
    const { text, calls, cutOff } = await ask({ system, tools, messages: conversation });
    if (text) said.push(text);
    // A cut-off answer may hold a half-written tool call, so nothing from it is run.
    if (cutOff) return [...said, '(התשובה נקטעה, נסו לבקש פחות בבת אחת)'].join('\n\n');
    if (!calls.length) return said.join('\n\n');

    conversation.push({ role: 'assistant', content: text, tool_calls: calls });
    for (const call of calls) {
      const { name } = call.function;
      let content: string;
      try {
        const input = readInput(
          tools.find((tool) => tool.name === name),
          call
        );
        const output = await execute(name, input);
        content = typeof output === 'string' ? output : JSON.stringify(output);
      } catch (err) {
        content = `Error: ${err.message}`;
      }
      conversation.push({ role: 'tool', tool_call_id: call.id, name, content });
    }
  }
  return [...said, '(עצרתי אחרי יותר מדי צעדים, נסו בקשה ממוקדת יותר)'].join('\n\n');
}

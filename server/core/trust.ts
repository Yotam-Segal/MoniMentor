// Outbound HTTP with closed-network support: an optional caCertPath PEM lets a self-signed or
// internal-CA server (on-prem Jira/Confluence/GitLab/Exchange/Matomo, or the local LLM endpoint) be
// trusted. Without a CA file the global fetch is used (keeps gzip, redirects and any proxy); with
// one, the request goes through node:https so the internal root CA can be added to the trust store.
// Lives in core/ so both the connectors and the LLM layer may use it (core must not import an area).
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { readFileSync } from 'node:fs';
import { AppError } from './errors.ts';

/**
 * Trust the machine's certificate store for every outbound TLS connection, so an internal / self-signed
 * server (whose root CA IT installed in the Windows store) works without a per-connection CA file —
 * the way a browser does. Best-effort: needs Node's native system-CA API (Node 22.15+); a no-op otherwise.
 */
export function installSystemTrust(): void {
  const api = tls as unknown as {
    getCACertificates?: (type: string) => string[];
    setDefaultCACertificates?: (certs: string[]) => void;
  };
  if (
    typeof api.getCACertificates !== 'function' ||
    typeof api.setDefaultCACertificates !== 'function'
  )
    return;
  try {
    const bundled = api.getCACertificates('bundled');
    const system = api.getCACertificates('system');
    api.setDefaultCACertificates([...bundled, ...system]);
  } catch (err) {
    console.warn('[trust] could not load the system certificate store:', (err as Error).message);
  }
}

export type HttpOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  /** PEM bundle with the internal root CA, for a server whose certificate the machine does not trust yet. */
  caCertPath?: string | null;
  signal?: AbortSignal;
};

export type HttpResult = { ok: boolean; status: number; text: string };

// A PEM file read once and kept; combined with Node's built-in roots so public hosts keep working.
const bundles = new Map<string, string[]>();
function caBundle(caCertPath: string): string[] {
  let bundle = bundles.get(caCertPath);
  if (!bundle) {
    let pem: string;
    try {
      pem = readFileSync(caCertPath, 'utf8');
    } catch {
      throw new AppError(`לא נמצא קובץ אישור (CA) בנתיב ${caCertPath}`);
    }
    bundle = [...tls.rootCertificates, pem];
    bundles.set(caCertPath, bundle);
  }
  return bundle;
}

function viaNode(url: string, opts: HttpOptions, ca: string[]): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const lib = target.protocol === 'https:' ? https : http;
    const request = lib.request(
      target,
      {
        method: opts.method ?? 'GET',
        // node:https does not decompress; ask for identity so the body is plain text.
        headers: { 'Accept-Encoding': 'identity', ...opts.headers },
        timeout: opts.timeoutMs ?? 30000,
        ...(target.protocol === 'https:' ? { ca } : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c as Buffer));
        res.on('end', () =>
          resolve({
            ok: (res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 300,
            status: res.statusCode ?? 0,
            text: Buffer.concat(chunks).toString('utf8'),
          })
        );
      }
    );
    request.on('error', reject);
    request.on('timeout', () => request.destroy(new Error('timeout')));
    if (opts.signal)
      opts.signal.addEventListener('abort', () => request.destroy(new Error('aborted')));
    if (opts.body) request.write(opts.body);
    request.end();
  });
}

async function viaFetch(url: string, opts: HttpOptions): Promise<HttpResult> {
  const res = await fetch(url, {
    method: opts.method ?? 'GET',
    headers: opts.headers,
    body: opts.body,
    signal: opts.signal ?? AbortSignal.timeout(opts.timeoutMs ?? 30000),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

/** One request; uses node:https only when a CA file is given, so public hosts keep fetch's behaviour. */
export function httpRequest(url: string, opts: HttpOptions = {}): Promise<HttpResult> {
  return opts.caCertPath ? viaNode(url, opts, caBundle(opts.caCertPath)) : viaFetch(url, opts);
}

export type StreamResult = { ok: boolean; status: number; errorText: string };

/** A streaming request: each body chunk is handed to onChunk as it arrives (for SSE from the LLM endpoint). */
export async function httpStream(
  url: string,
  opts: HttpOptions,
  onChunk: (text: string) => void
): Promise<StreamResult> {
  if (opts.caCertPath) return streamViaNode(url, opts, caBundle(opts.caCertPath), onChunk);
  const res = await fetch(url, {
    method: opts.method ?? 'POST',
    headers: opts.headers,
    body: opts.body,
    signal: opts.signal ?? AbortSignal.timeout(opts.timeoutMs ?? 120000),
  });
  if (!res.ok || !res.body) return { ok: res.ok, status: res.status, errorText: await res.text() };
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onChunk(decoder.decode(value, { stream: true }));
  }
  return { ok: true, status: res.status, errorText: '' };
}

function streamViaNode(
  url: string,
  opts: HttpOptions,
  ca: string[],
  onChunk: (text: string) => void
): Promise<StreamResult> {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const lib = target.protocol === 'https:' ? https : http;
    const request = lib.request(
      target,
      {
        method: opts.method ?? 'POST',
        headers: { 'Accept-Encoding': 'identity', ...opts.headers },
        timeout: opts.timeoutMs ?? 120000,
        ...(target.protocol === 'https:' ? { ca } : {}),
      },
      (res) => {
        const ok = (res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 300;
        const decoder = new TextDecoder();
        const errorChunks: string[] = [];
        res.on('data', (c) =>
          ok ? onChunk(decoder.decode(c as Buffer, { stream: true })) : errorChunks.push(String(c))
        );
        res.on('end', () =>
          resolve({ ok, status: res.statusCode ?? 0, errorText: errorChunks.join('') })
        );
      }
    );
    request.on('error', reject);
    request.on('timeout', () => request.destroy(new Error('timeout')));
    if (opts.signal)
      opts.signal.addEventListener('abort', () => request.destroy(new Error('aborted')));
    if (opts.body) request.write(opts.body);
    request.end();
  });
}

const TLS_CODES =
  /self.?signed|unable to (verify|get).*(cert|issuer)|cert.*(expired|not yet valid)|ERR_TLS|ERR_SSL|altname/i;

/** A certificate failure (walks the cause chain undici/node wraps the socket error in). */
export function isTlsError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const code = (current as { code?: unknown }).code;
    const message = (current as { message?: unknown }).message;
    if (typeof code === 'string' && TLS_CODES.test(code)) return true;
    if (typeof message === 'string' && TLS_CODES.test(message)) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** The message shown when a server's certificate is not trusted: tell the user how to fix it in a closed network. */
export function untrustedCertificateMessage(service: string, url: string): string {
  const host = (() => {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  })();
  return `האישור (certificate) של ${service} בכתובת ${host} אינו מהימן במחשב הזה. ברשת סגורה הוסיפו את ה-root CA של הארגון בשדה "קובץ אישור CA", או בקשו מ-IT להתקין אותו במחשב.`;
}

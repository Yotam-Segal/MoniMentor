// Requests to servers inside the organization, whose certificates are signed by its own authority. Node does not read
// the Windows certificate store, where that authority is installed, so it is added here. Certificates are always checked.
import { execFile } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { rootCertificates } from 'node:tls';
import { promisify } from 'node:util';
import { AppError } from './errors.ts';

const TIMEOUT_MS = 30000;
const STORE_SCRIPT = `
$now = Get-Date
foreach ($store in 'Cert:\\LocalMachine\\Root','Cert:\\CurrentUser\\Root','Cert:\\LocalMachine\\CA','Cert:\\CurrentUser\\CA') {
  Get-ChildItem -LiteralPath $store -ErrorAction SilentlyContinue | Where-Object { $_.NotAfter -gt $now } |
    ForEach-Object { [Convert]::ToBase64String($_.RawData) }
}`;

type PowerShellOptions = {
  /** What the script reads from its standard input; plain ASCII only. */
  input?: string;
  timeoutMs?: number;
};

/** Runs a fixed script in Windows PowerShell. Values go in `env` or `input`, never into the script's text. */
export async function runPowerShell(
  script: string,
  env: Record<string, string> = {},
  { input = '', timeoutMs = 60000 }: PowerShellOptions = {}
): Promise<string> {
  const quiet = `$ProgressPreference = 'SilentlyContinue'\n${script}`;
  const running = promisify(execFile)(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-EncodedCommand',
      Buffer.from(quiet, 'utf16le').toString('base64'),
    ],
    {
      env: { ...process.env, ...env },
      timeout: timeoutMs,
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    }
  );
  // A script that ended early does not read its input; its own error is the one that counts.
  running.child.stdin?.on('error', () => {});
  running.child.stdin?.end(input);
  return (await running).stdout;
}

/** The certificates in an export with one base64 certificate per line. An unreadable one is skipped. */
export function parseCertificates(exported: string): string[] {
  const lines = new Set(exported.split(/\r?\n/).map((line) => line.trim()));
  return [...lines].filter(Boolean).flatMap((line) => {
    try {
      return [new X509Certificate(Buffer.from(line, 'base64')).toString()];
    } catch {
      return [];
    }
  });
}

let windowsCertificates: Promise<string[]> | null = null;

// Read once per run. A failed read is tried again on the next request.
function readWindowsCertificates(): Promise<string[]> {
  if (process.platform !== 'win32') return Promise.resolve([]);
  windowsCertificates ??= runPowerShell(STORE_SCRIPT)
    .then(parseCertificates)
    .catch((err) => {
      console.error('[windows certificates]', err.message);
      windowsCertificates = null;
      return [];
    });
  return windowsCertificates;
}

export type OrgResponse = { status: number; headers: IncomingHttpHeaders; text: string };
/** A server's address as typed by the user, without a closing slash. Only https, so that no secret travels in the open. */
export function serverAddress(typed: string, name: string): string {
  const address = typed.trim().replace(/\/+$/, '');
  const allowed =
    /^https:\/\//.test(address) || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(address);
  if (!allowed || !URL.canParse(address))
    throw new AppError(`כתובת ה-${name} חייבת להתחיל ב-https://`);
  return address;
}

type OrgRequest = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  /** How long the server may stay silent. An answer that keeps arriving is not cut. */
  silenceMs?: number;
  /** Stops the request. */
  signal?: AbortSignal;
  /** Gets a successful answer piece by piece, as it arrives. */
  onText?: (text: string) => void;
};

const isCertificateError = (code = '') => /CERT|UNABLE_TO|SELF_SIGNED|ALTNAME/.test(code);

function describe(host: string, code?: string): string {
  if (isCertificateError(code))
    return `האישור של ${host} לא מוכר במחשב הזה – צריך להתקין ב-Windows את אישור השורש של הארגון`;
  if (code === 'SILENT') return `${host} לא ענה בזמן. נסו שוב`;
  return `לא ניתן להגיע ל-${host} – בדקו את הכתובת ושאתם מחוברים לרשת הארגון`;
}

/** Sends one request and reads the whole answer. Redirects are not followed: to an API they mean a login page. */
export async function orgFetch(
  address: string,
  { method = 'GET', headers = {}, body, silenceMs = TIMEOUT_MS, signal, onText }: OrgRequest = {}
): Promise<OrgResponse> {
  const url = new URL(address);
  const secure = url.protocol === 'https:';
  const ca = secure ? [...rootCertificates, ...(await readWindowsCertificates())] : undefined;
  const length = body === undefined ? {} : { 'Content-Length': String(Buffer.byteLength(body)) };

  return new Promise<OrgResponse>((resolve, reject) => {
    const request = (secure ? httpsRequest : httpRequest)(
      url,
      {
        method,
        headers: { ...headers, ...length },
        ca,
        signal,
      },
      (response) => {
        const status = response.statusCode ?? 0;
        let text = '';
        // Decodes across pieces, so a Hebrew letter split between two of them stays whole.
        response.setEncoding('utf8');
        response.on('data', (piece: string) => {
          text += piece;
          if (status >= 200 && status < 300) onText?.(piece);
        });
        response.on('error', reject);
        response.on('end', () => resolve({ status, headers: response.headers, text }));
      }
    );
    request.setTimeout(silenceMs, () =>
      request.destroy(Object.assign(new Error('no answer in time'), { code: 'SILENT' }))
    );
    request.on('error', reject);
    request.end(body);
  }).catch((err) => {
    throw new AppError(describe(url.host, err.code), 502, { cause: err });
  });
}

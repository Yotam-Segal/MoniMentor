// Exchange connector (EWS, read-only). Connects with Windows Integrated Authentication (Negotiate):
// the request runs as the signed-in Windows user — no password. On-prem this is how Outlook/EWS
// authenticates. We post the EWS SOAP through PowerShell's Invoke-WebRequest -UseDefaultCredentials,
// which does the Negotiate handshake and trusts the machine's certificate store (so no CA file either).
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppError } from '@server/core/errors.ts';

// GetFolder on the well-known "inbox" distinguished folder, as the given mailbox.
function getFolderEnvelope(mailbox: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:t="http://schemas.microsoft.com/exchange/services/2006/types"
  xmlns:m="http://schemas.microsoft.com/exchange/services/2006/messages">
  <soap:Header><t:RequestServerVersion Version="Exchange2013"/></soap:Header>
  <soap:Body>
    <m:GetFolder>
      <m:FolderShape><t:BaseShape>Default</t:BaseShape></m:FolderShape>
      <m:FolderIds>
        <t:DistinguishedFolderId Id="inbox">
          <t:Mailbox><t:EmailAddress>${mailbox}</t:EmailAddress></t:Mailbox>
        </t:DistinguishedFolderId>
      </m:FolderIds>
    </m:GetFolder>
  </soap:Body>
</soap:Envelope>`;
}

const tagValue = (xml: string, tag: string) =>
  xml.match(new RegExp(`<t:${tag}[^>]*>([^<]*)</t:${tag}>`))?.[1] ?? null;

// Posts the SOAP body to EWS as the current Windows user and returns the response XML.
function postThroughWindows(ewsUrl: string, soap: string): Promise<string> {
  if (process.platform !== 'win32')
    throw new AppError('חיבור Exchange עם הזדהות Windows זמין רק על Windows');
  const dir = mkdtempSync(join(tmpdir(), 'monimentor-ews-'));
  const bodyFile = join(dir, 'request.xml');
  writeFileSync(bodyFile, soap, 'utf8');
  // PowerShell reads the body from the file (avoids quoting), posts it, and prints the response or an error marker.
  const script =
    `$ErrorActionPreference='Stop'; ` +
    `try { ` +
    `$b = Get-Content -Raw -LiteralPath $env:EWS_BODY; ` +
    `$r = Invoke-WebRequest -Uri $env:EWS_URL -Method Post -ContentType 'text/xml; charset=utf-8' ` +
    `-Body $b -UseDefaultCredentials -UseBasicParsing -TimeoutSec 30; ` +
    `[Console]::Out.Write($r.Content) ` +
    `} catch { ` +
    `$code = $_.Exception.Response.StatusCode.value__; ` +
    `[Console]::Out.Write('EWS_ERROR:' + $code + ':' + $_.Exception.Message) }`;

  return new Promise<string>((resolve, reject) => {
    const child = spawn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-WindowStyle',
        'Hidden',
        '-Command',
        script,
      ],
      {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, EWS_URL: ewsUrl, EWS_BODY: bodyFile },
      }
    );
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new AppError('שרת ה-EWS לא הגיב בזמן'));
    }, 35000);
    child.stdout.on('data', (c) => (out += c.toString('utf8')));
    child.stderr.on('data', (c) => (err += c.toString('utf8')));
    child.on('error', () => {
      clearTimeout(timer);
      reject(new AppError('לא ניתן להריץ PowerShell לחיבור Exchange'));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      rmSync(dir, { recursive: true, force: true });
      if (code !== 0 && !out) return reject(new AppError(err.trim() || 'חיבור Exchange נכשל'));
      resolve(out);
    });
  });
}

export async function fetchExchange(cfg) {
  const url = cfg.ewsUrl.trim();
  if (!/^https?:\/\//.test(url))
    throw new AppError('כתובת ה-EWS חייבת להתחיל ב-https:// (או http:// ברשת פנימית)');
  const mailbox = cfg.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mailbox)) throw new AppError('כתובת תיבת הדואר לא תקינה');

  const response = await postThroughWindows(url, getFolderEnvelope(mailbox));
  const marker = response.match(/^EWS_ERROR:(\d*):([\s\S]*)/);
  if (marker) {
    if (marker[1] === '401')
      throw new AppError('הזדהות Windows נכשלה מול Exchange (401). ודאו שהמחשב מחובר לדומיין.');
    throw new AppError(`Exchange: ${marker[2].trim().slice(0, 200) || `HTTP ${marker[1]}`}`);
  }
  // EWS answers with a per-folder ResponseCode; a non-success one means the request was understood but refused.
  const responseCode = tagValue(response, 'ResponseCode');
  if (responseCode && responseCode !== 'NoError') throw new AppError(`Exchange: ${responseCode}`);
  if (!/GetFolderResponse/.test(response))
    throw new AppError('התשובה אינה EWS תקין – בדקו את כתובת ה-EWS');

  return {
    mailbox,
    folder: tagValue(response, 'DisplayName') ?? 'Inbox',
    total: Number(tagValue(response, 'TotalCount') ?? 0),
    unread: Number(tagValue(response, 'UnreadCount') ?? 0),
  };
}

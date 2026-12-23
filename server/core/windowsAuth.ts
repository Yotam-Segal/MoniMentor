// Signs in to a site of the organization as the current Windows user, without a password. It runs in PowerShell, since
// Node cannot prove who the Windows user is. Either once, for the site's session cookies, or for each request of a
// service that has no sessions. Nothing is saved.
import { AppError } from './errors.ts';
import { runPowerShell } from './orgHttp.ts';

// Redirects are followed by hand, so that the user's identity is offered only to the servers that were allowed.
const SIGN_IN_SCRIPT = `
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$start = [Uri]$env:SIGN_IN_URL
$hosts = @($env:SIGN_IN_HOSTS -split ',' | Where-Object { $_ })
$cookies = New-Object Net.CookieContainer
$problem = $null
$at = $start.Authority
function Test-Allowed([Uri]$target) {
  if ($start.Scheme -eq 'https' -and $target.Scheme -ne 'https') { return $false }
  if ($target.Authority -eq $start.Authority) { return $true }
  foreach ($entry in $hosts) {
    if ($target.Host -eq $entry -or ($entry.StartsWith('.') -and $target.Host.EndsWith($entry))) { return $true }
  }
  return $false
}
try {
  $url = $start
  for ($i = 0; $i -lt 12; $i++) {
    $at = $url.Authority
    $request = [Net.HttpWebRequest]::Create($url)
    $request.UseDefaultCredentials = $true
    $request.CookieContainer = $cookies
    $request.AllowAutoRedirect = $false
    $request.Proxy = $null
    $request.Accept = 'text/html,application/xhtml+xml'
    $request.Timeout = 30000
    $response = $request.GetResponse()
    $status = [int]$response.StatusCode
    $location = $response.Headers['Location']
    $response.Close()
    if ($status -lt 300 -or $status -ge 400 -or -not $location) { break }
    $next = New-Object Uri($url, $location)
    if (-not (Test-Allowed $next)) { $problem = 'redirect'; $at = $next.Authority; break }
    $url = $next
  }
  if (-not $problem -and $url.Authority -ne $start.Authority) { $problem = 'stopped' }
} catch {
  $web = $_.Exception
  while ($web -and $web -isnot [Net.WebException]) { $web = $web.InnerException }
  if ($web -and $web.Response -and [int]$web.Response.StatusCode -eq 401) { $problem = 'rejected' }
  elseif ($web) { $problem = [string]$web.Status }
  else { $problem = 'unknown' }
}
$cookie = $cookies.GetCookieHeader([Uri]$env:SIGN_IN_COOKIES_FOR)
[Console]::Out.Write((ConvertTo-Json -Compress @{ cookie = $cookie; problem = $problem; at = $at }))`;

type WindowsSignIn = {
  /** The page that asks for Windows authentication. */
  startUrl: string;
  /** The address the session's cookies are needed for. */
  cookiesFor: string;
  /** Other servers the sign-in may pass through: a host, or ".domain" for everything under it. */
  hosts?: string[];
};

const explain = (problem: string, at: string) =>
  ({
    rejected: `${at} לא קיבל את ההתחברות עם משתמש ה-Windows`,
    redirect: `ההתחברות הועברה לשרת אחר (${at}), ולכן נעצרה`,
    stopped: `ההתחברות נעצרה בדף כניסה של ${at}`,
    TrustFailure: `האישור של ${at} לא מוכר במחשב הזה – צריך להתקין ב-Windows את אישור השורש של הארגון`,
  })[problem] ?? `לא ניתן להגיע ל-${at} להתחברות (${problem})`;

/** Signs in and returns the Cookie header of the session. */
export async function signInWithWindows({
  startUrl,
  cookiesFor,
  hosts = [],
}: WindowsSignIn): Promise<string> {
  if (process.platform !== 'win32')
    throw new AppError('התחברות עם משתמש Windows אפשרית רק ב-Windows');
  const output = await runPowerShell(SIGN_IN_SCRIPT, {
    SIGN_IN_URL: startUrl,
    SIGN_IN_COOKIES_FOR: cookiesFor,
    SIGN_IN_HOSTS: hosts.join(','),
  }).catch((err) => {
    throw new AppError('ההתחברות עם משתמש Windows נכשלה', 502, { cause: err });
  });
  const { cookie, problem, at } = JSON.parse(output) as {
    cookie: string;
    problem: string | null;
    at: string;
  };
  if (problem) throw new AppError(explain(problem, at), 502);
  if (!cookie) throw new AppError(`${at} לא פתח חיבור למשתמש ה-Windows`, 502);
  return cookie;
}

// One JSON line per request. It stops at the first one that got no answer at all.
const POST_SCRIPT = `
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::Expect100Continue = $false
foreach ($line in ([Console]::In.ReadToEnd() -split '\\s+' | Where-Object { $_ })) {
  $result = @{ status = 0; body = ''; problem = $null }
  $response = $null
  try {
    $bytes = [Convert]::FromBase64String($line)
    $request = [Net.HttpWebRequest]::Create([Uri]$env:POST_URL)
    $request.Method = 'POST'
    $request.UseDefaultCredentials = $true
    $request.AllowAutoRedirect = $false
    $request.Proxy = $null
    $request.ContentType = 'text/xml; charset=utf-8'
    $request.Accept = 'text/xml'
    $request.Timeout = 60000
    $request.ContentLength = $bytes.Length
    $stream = $request.GetRequestStream()
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Close()
    $response = $request.GetResponse()
  } catch {
    $web = $_.Exception
    while ($web -and $web -isnot [Net.WebException]) { $web = $web.InnerException }
    if ($web -and $web.Response) { $response = $web.Response }
    elseif ($web) { $result.problem = [string]$web.Status }
    else { $result.problem = 'unknown' }
  }
  if ($response) {
    try {
      $result.status = [int]$response.StatusCode
      $memory = New-Object IO.MemoryStream
      $response.GetResponseStream().CopyTo($memory)
      $result.body = [Convert]::ToBase64String($memory.ToArray())
    } catch { $result.problem = 'ReceiveFailure' }
    $response.Close()
  }
  [Console]::Out.WriteLine((ConvertTo-Json -Compress $result))
  if ($result.problem) { break }
}`;

const POST_TIMEOUT_MS = 5 * 60000;

/** Sends XML requests to one address, in order, each as the current Windows user. Redirects are not followed. */
export type WindowsPost = (
  url: string,
  bodies: string[]
) => Promise<{ status: number; body: string }[]>;

export const postWithWindows: WindowsPost = async (url, bodies) => {
  if (process.platform !== 'win32')
    throw new AppError('התחברות עם משתמש Windows אפשרית רק ב-Windows');
  const { host } = new URL(url);
  const input = bodies.map((body) => Buffer.from(body, 'utf8').toString('base64')).join('\n');
  const output = await runPowerShell(
    POST_SCRIPT,
    { POST_URL: url },
    { input, timeoutMs: POST_TIMEOUT_MS }
  ).catch((err) => {
    throw new AppError(`הקריאה מ-${host} נכשלה או ארכה יותר מדי. נסו שוב`, 502, { cause: err });
  });
  const answers = output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { status: number; body: string; problem: string | null });
  const failed = answers.find(({ problem }) => problem);
  if (failed) throw new AppError(explain(failed.problem, host), 502);
  if (answers.length !== bodies.length) throw new AppError(`${host} לא ענה. נסו שוב`, 502);
  return answers.map(({ status, body }) => ({
    status,
    body: Buffer.from(body, 'base64').toString('utf8'),
  }));
};

// Shared helpers for the connectors. All connectors are read-only: they only issue GET requests.
import { UpstreamError } from '@server/core/errors.ts';
import { httpRequest } from '@server/core/trust.ts';

export const TZ = process.env.TZ_NAME || 'Asia/Jerusalem';

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
// Date -> { date: 'YYYY-MM-DD', time: 'HH:MM' } in the configured time zone.
export const local = (d) => {
  const p = Object.fromEntries(fmt.formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};
export const today = () => local(new Date()).date;
export const shiftDays = (date, n) =>
  new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// `caCertPath` lets a self-signed / internal-CA host (on-prem GitHub Enterprise, GitLab) be trusted.
export async function getJson(
  url: string,
  headers?: Record<string, string>,
  caCertPath?: string | null
) {
  const res = await httpRequest(url, {
    headers: { Accept: 'application/json', ...headers },
    timeoutMs: 30000,
    caCertPath,
  });
  if (!res.ok) {
    // Only host and path are reported: query strings and headers may carry secrets.
    const { host, pathname } = new URL(url);
    throw new UpstreamError(`${host}${pathname} → HTTP ${res.status}`, res.status);
  }
  return res.text ? JSON.parse(res.text) : null;
}

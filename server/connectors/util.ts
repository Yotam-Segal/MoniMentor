// Shared helpers for the connectors. All connectors are read-only: they only issue GET requests.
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

export async function getJson(url: string, headers?: Record<string, string>) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    // Only host and path are reported: query strings and headers may carry secrets.
    const { host, pathname } = new URL(url);
    const err: HttpError = new Error(`${host}${pathname} → HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// An Error that also carries the HTTP status of the failed request.
export type HttpError = Error & { status?: number };

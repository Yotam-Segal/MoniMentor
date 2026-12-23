// Matomo analytics connector: exchanges the user's login for a read token, then reads the last 30 days of the first
// site the user may view. Read-only. Matomo answers errors with HTTP 200 and { result: 'error' }, handled below.
import { AppError, UpstreamError } from '@server/core/errors.ts';
import { orgFetch, serverAddress } from '@server/core/orgHttp.ts';

export type MatomoConfig = { url: string; username: string; password: string };
export type MatomoData = {
  site: string;
  sites: number;
  visits: number;
  uniqueVisitors: number;
  actions: number;
  pageviews: number;
};

// Sends one Reporting API request and parses its JSON. The secrets travel in the POST body, which orgFetch never logs.
async function post(base: string, params: Record<string, string>): Promise<any> {
  const body = new URLSearchParams({ module: 'API', format: 'json', ...params }).toString();
  const { status, text } = await orgFetch(`${base}/index.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (status < 200 || status >= 300)
    throw new UpstreamError(`Matomo ${params.method} → HTTP ${status}`, status);
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new AppError('התשובה לא הגיעה מ-Matomo – בדקו את הכתובת', 502, { cause: err });
  }
}

// Turns Matomo's own error answer into a failure the user sees.
function ensure(data: any, method: string): any {
  if (data && data.result === 'error')
    throw new UpstreamError(`Matomo: ${data.message ?? method}`, 502);
  return data;
}

const number = (value: unknown): number => Number(value ?? 0) || 0;

export async function fetchMatomo(cfg: MatomoConfig): Promise<MatomoData> {
  const base = serverAddress(cfg.url, 'Matomo');

  const auth = await post(base, {
    method: 'UsersManager.createAppSpecificTokenAuth',
    userLogin: cfg.username,
    passwordConfirmation: cfg.password,
    description: 'Bina',
  });
  if (auth?.result === 'error' || !auth?.value)
    throw new UpstreamError('Matomo דחה את שם המשתמש או הסיסמה', 401);
  const token = auth.value as string;

  const sites = ensure(
    await post(base, { method: 'SitesManager.getSitesWithAtLeastViewAccess', token_auth: token }),
    'sites'
  );
  if (!Array.isArray(sites) || !sites.length)
    throw new AppError('אין ב-Matomo אתר שאפשר לצפות בו עם המשתמש הזה');
  const main = sites[0];

  const visits = ensure(
    await post(base, {
      method: 'VisitsSummary.get',
      idSite: String(main.idsite),
      period: 'range',
      date: 'last30',
      token_auth: token,
    }),
    'visits'
  );
  return {
    site: main.name ?? String(main.idsite),
    sites: sites.length,
    visits: number(visits.nb_visits),
    uniqueVisitors: number(visits.nb_uniq_visitors),
    actions: number(visits.nb_actions),
    pageviews: number(visits.nb_pageviews ?? visits.nb_actions),
  };
}

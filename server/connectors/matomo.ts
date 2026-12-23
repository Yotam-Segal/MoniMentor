// Matomo connector (Reporting API, read-only). Signs in with the user's Matomo username and password
// to obtain an app token, then reads a 30-day visits summary so the manager sees web-analytics traffic
// next to the other sources. The internal https certificate is trusted through the machine's cert store.
import { AppError } from '@server/core/errors.ts';
import { httpRequest, isTlsError, untrustedCertificateMessage } from '@server/core/trust.ts';

export const DEFAULT_MATOMO_URL = 'https://matomo.army.idf/';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// Every Matomo API call is a POST to index.php; the API answers HTTP 200 even for errors, as { result: 'error' }.
function matomoClient(base: string, caCertPath?: string | null) {
  return async (method: string, extra: Record<string, string> = {}) => {
    const body = new URLSearchParams({ module: 'API', method, format: 'JSON', ...extra });
    const res = await httpRequest(`${base}/index.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
      timeoutMs: 30000,
      caCertPath: caCertPath || null,
    }).catch((err) => {
      if (isTlsError(err)) throw new AppError(untrustedCertificateMessage('Matomo', base));
      throw new AppError('לא ניתן להגיע ל-Matomo', 502, { cause: err });
    });
    if (!res.ok) throw new AppError(`Matomo החזיר HTTP ${res.status}`);
    let data;
    try {
      data = JSON.parse(res.text);
    } catch {
      throw new AppError('Matomo החזיר תשובה שאינה JSON – בדקו שהכתובת מצביעה על Matomo');
    }
    if (data && data.result === 'error') throw new AppError(`Matomo: ${data.message ?? 'שגיאה'}`);
    return data;
  };
}

export async function fetchMatomo(cfg) {
  const base = (cfg.url?.trim() || DEFAULT_MATOMO_URL).replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base))
    throw new AppError('כתובת ה-Matomo חייבת להתחיל ב-https:// (או http:// ברשת פנימית)');
  const username = String(cfg.username ?? '').trim();
  const password = String(cfg.password ?? '');
  if (!username || !password) throw new AppError('צריך שם משתמש וסיסמה של Matomo');

  // Exchange the username+password for an app token (validates the credentials at the same time).
  const auth = matomoClient(base, cfg.caCertPath);
  const token = (
    await auth('UsersManager.createAppSpecificTokenAuth', {
      userLogin: username,
      passwordConfirmation: password,
      description: 'MoniMentor',
      expireHours: '0',
    })
  )?.value;
  if (!token) throw new AppError('Matomo דחה את שם המשתמש או הסיסמה');

  const call = (method: string, extra: Record<string, string> = {}) =>
    auth(method, { token_auth: token, ...extra });

  // The first site the user may see, and its last-30-days summary.
  const sites = await call('SitesManager.getSitesWithAtLeastViewAccess');
  const site = Array.isArray(sites) ? sites[0] : null;
  if (!site)
    return { site: null, sites: 0, visits: 0, uniqueVisitors: 0, actions: 0, pageviews: 0 };
  const summary = await call('VisitsSummary.get', {
    idSite: String(site.idsite),
    period: 'range',
    date: 'last30',
  });

  return {
    site: site.name ?? `Site ${site.idsite}`,
    mainUrl: site.main_url ?? null,
    sites: Array.isArray(sites) ? sites.length : 1,
    visits: num(summary.nb_visits),
    uniqueVisitors: num(summary.nb_uniq_visitors),
    actions: num(summary.nb_actions),
    pageviews: num(summary.nb_pageviews ?? summary.nb_actions),
  };
}

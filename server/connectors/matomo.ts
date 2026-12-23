// Matomo connector (Reporting API, read-only). Pulls a visits summary for the last 30 days so the
// manager sees web-analytics traffic next to the other sources. Works against a self-hosted Matomo
// in a closed network (optional CA file). The auth token is sent in the POST body, never in the URL.
import { AppError } from '@server/core/errors.ts';
import { httpRequest, isTlsError, untrustedCertificateMessage } from '@server/core/trust.ts';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function matomoClient(cfg) {
  const base = cfg.url.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base))
    throw new AppError('כתובת ה-Matomo חייבת להתחיל ב-https:// (או http:// ברשת פנימית)');
  const siteId = String(cfg.siteId ?? '').trim();
  if (!/^\d+$/.test(siteId)) throw new AppError('מזהה האתר (Site ID) חייב להיות מספר');

  // The API answers HTTP 200 even for errors, with { result: 'error', message }.
  return async (method: string, extra: Record<string, string> = {}) => {
    const body = new URLSearchParams({
      module: 'API',
      method,
      idSite: siteId,
      format: 'JSON',
      token_auth: String(cfg.token ?? '').trim(),
      ...extra,
    });
    const res = await httpRequest(`${base}/index.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
      timeoutMs: 30000,
      caCertPath: cfg.caCertPath || null,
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
    if (data && data.result === 'error')
      throw new AppError(`Matomo: ${data.message ?? 'שגיאה'} – בדקו את מזהה האתר ואת הטוקן`);
    return data;
  };
}

export async function fetchMatomo(cfg) {
  const call = matomoClient(cfg);
  const site = await call('SitesManager.getSiteFromId');
  const version = await call('API.getMatomoVersion').catch(() => null);
  // Last 30 days as one range, so the summary is a single row.
  const summary = await call('VisitsSummary.get', { period: 'range', date: 'last30' });

  return {
    site: site?.name ?? `Site ${cfg.siteId}`,
    mainUrl: site?.main_url ?? null,
    version: version?.value ?? null,
    period: 'last30',
    visits: num(summary.nb_visits),
    uniqueVisitors: num(summary.nb_uniq_visitors),
    actions: num(summary.nb_actions),
    pageviews: num(summary.nb_pageviews ?? summary.nb_actions),
    bounceRate: summary.bounce_rate ?? null,
  };
}

// Confluence connector (read-only). Supports Confluence Cloud (email + API token, Basic auth) and
// on-prem Server/Data Center (Personal Access Token as a Bearer), for a closed network with an
// optional CA file. Reads the spaces the user can see so the manager has the knowledge base linked.
import { AppError, UpstreamError } from '@server/core/errors.ts';
import { httpRequest, isTlsError, untrustedCertificateMessage } from '@server/core/trust.ts';

const isCloud = (cfg) =>
  cfg.deployment ? cfg.deployment !== 'server' : /\.atlassian\.net/i.test(cfg.baseUrl ?? '');

function confluenceClient(cfg) {
  const cloud = isCloud(cfg);
  const base = cfg.baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base))
    throw new AppError('כתובת ה-Confluence חייבת להתחיל ב-https:// (או http:// ברשת פנימית)');
  if (cloud && !cfg.email) throw new AppError('ב-Confluence Cloud צריך גם אימייל');
  // Cloud serves the REST API under /wiki; Server/DC at the root.
  const apiBase = `${base}${cloud ? '/wiki' : ''}/rest/api`;
  const authorization = cloud
    ? `Basic ${Buffer.from(`${cfg.email}:${cfg.token}`).toString('base64')}`
    : `Bearer ${cfg.token}`;

  return async (path: string) => {
    const res = await httpRequest(`${apiBase}${path}`, {
      headers: { Accept: 'application/json', Authorization: authorization },
      timeoutMs: 30000,
      caCertPath: cfg.caCertPath || null,
    }).catch((err) => {
      if (isTlsError(err)) throw new AppError(untrustedCertificateMessage('Confluence', base));
      throw new AppError('לא ניתן להגיע ל-Confluence', 502, { cause: err });
    });
    if (!res.ok) {
      if (res.status === 401)
        throw new AppError(
          cloud
            ? 'Confluence דחה את ההתחברות – בדקו את האימייל ואת ה-API token'
            : 'Confluence דחה את ה-Personal Access Token'
        );
      throw new UpstreamError(`Confluence ${path.split('?')[0]} → HTTP ${res.status}`, res.status);
    }
    return res.text ? JSON.parse(res.text) : null;
  };
}

export async function fetchConfluence(cfg) {
  const get = confluenceClient(cfg);
  const page = await get('/space?limit=100&type=global');
  const spaces = (page.results ?? []).map((s) => ({ key: s.key, name: s.name }));
  return { spaces, total: page.size ?? spaces.length };
}

// Confluence connector: lists the spaces of the organization's own Confluence (Server / Data Center), as the current
// Windows user or with an optional personal token. Read-only, like the other connectors.
import { AppError, UpstreamError } from '@server/core/errors.ts';
import { orgFetch, serverAddress, type OrgResponse } from '@server/core/orgHttp.ts';
import { dropSession, sessionCookie } from './windowsSignIn.ts';

export type ConfluenceConfig = { baseUrl: string; token?: string };
export type ConfluenceData = { spaces: string[] };

const MAX_SPACES = 500;

// Confluence, like Jira, answers an unauthenticated request with a redirect or a login page, not only with 401.
const signedOut = ({ status, headers }: OrgResponse) =>
  status === 401 ||
  (status >= 300 && status < 400) ||
  (status < 300 && /text\/html/i.test(headers['content-type'] ?? ''));

function confluenceClient({ baseUrl, token }: ConfluenceConfig) {
  const base = serverAddress(baseUrl, 'Confluence');
  const send = (path: string, auth: object) =>
    orgFetch(`${base}/rest/api${path}`, { headers: { Accept: 'application/json', ...auth } });

  async function get(path: string): Promise<any> {
    let answer: OrgResponse;
    if (token) {
      answer = await send(path, { Authorization: `Bearer ${token.trim()}` });
      if (signedOut(answer))
        throw new UpstreamError('Confluence דחה את הטוקן האישי – בדקו אותו, או צרו חדש', 401);
    } else {
      const cookie = await sessionCookie(base);
      answer = await send(path, { Cookie: cookie });
      if (signedOut(answer)) {
        await dropSession(base, cookie);
        throw new UpstreamError(
          'Confluence לא מקבל את ההתחברות עם משתמש ה-Windows. אפשר להתחבר עם טוקן אישי במקום',
          401
        );
      }
    }
    if (answer.status < 200 || answer.status >= 300)
      throw new UpstreamError(
        `Confluence ${path.split('?')[0]} → HTTP ${answer.status}`,
        answer.status
      );
    try {
      return JSON.parse(answer.text);
    } catch (err) {
      throw new AppError('התשובה לא הגיעה מ-Confluence – בדקו את הכתובת', 502, { cause: err });
    }
  }
  return { get };
}

/** The spaces the user can see (up to MAX_SPACES). */
export async function fetchConfluence(cfg: ConfluenceConfig): Promise<ConfluenceData> {
  const { get } = confluenceClient(cfg);
  const spaces: string[] = [];
  for (let start = 0; start < MAX_SPACES; start += 50) {
    const page = await get(`/space?limit=50&start=${start}`);
    const results = page.results ?? [];
    for (const space of results) spaces.push(space.name ?? space.key);
    if (results.length < 50) break;
  }
  return { spaces };
}

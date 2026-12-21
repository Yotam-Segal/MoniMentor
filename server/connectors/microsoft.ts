// Microsoft Graph connector: sign-in with a device code, then read-only access to calendars and mail.
import { AppError, UpstreamError } from '@server/core/errors.ts';
import { local, today, shiftDays } from './util.ts';

const SCOPE = 'offline_access User.Read Calendars.Read Calendars.Read.Shared Mail.Read';
const PAST_DAYS = 30;
const FUTURE_DAYS = 90;
const MAX_PAGES = 10;

const loginBase = () =>
  (
    process.env.MS_LOGIN_URL ||
    `https://login.microsoftonline.com/${process.env.MS_TENANT || 'consumers'}`
  ).replace(/\/+$/, '');
const graphBase = () =>
  (process.env.MS_GRAPH_URL || 'https://graph.microsoft.com/v1.0').replace(/\/+$/, '');

async function oauth(path, params) {
  const res = await fetch(`${loginBase()}/oauth2/v2.0/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(30000),
  });
  return { ok: res.ok, body: await res.json().catch(() => ({})) };
}
// Only the first line of Microsoft's description: the rest is tracing noise.
const oauthError = (body) =>
  new AppError(
    String(body.error_description || body.error || 'שגיאת התחברות ל-Microsoft').split('\n')[0]
  );

export async function startDeviceCode(clientId) {
  const { ok, body } = await oauth('devicecode', { client_id: clientId, scope: SCOPE });
  if (!ok) throw oauthError(body);
  return body;
}

// Waits until the user enters the code on Microsoft's page. `cancelled` stops the wait.
export async function pollDeviceCode(clientId, flow, cancelled) {
  let wait = (flow.interval ?? 5) * 1000;
  const deadline = Date.now() + (flow.expires_in ?? 900) * 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, wait));
    if (cancelled()) return null;
    const { ok, body } = await oauth('token', {
      client_id: clientId,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      device_code: flow.device_code,
    });
    if (ok) return body;
    if (body.error === 'slow_down') wait += 5000;
    else if (body.error !== 'authorization_pending') throw oauthError(body);
  }
  throw new AppError('פג תוקף הקוד, צריך להתחיל מחדש');
}

async function accessToken(cfg, onRefreshToken) {
  const { ok, body } = await oauth('token', {
    client_id: cfg.clientId,
    grant_type: 'refresh_token',
    refresh_token: cfg.refreshToken,
    scope: SCOPE,
  });
  if (!ok) throw oauthError(body);
  if (body.refresh_token) onRefreshToken?.(body.refresh_token); // Microsoft rotates it
  return body.access_token;
}

function graphClient(token) {
  const get = async (pathOrUrl: string, headers?: Record<string, string>) => {
    const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${graphBase()}${pathOrUrl}`;
    // The token is only ever sent to Graph, also when following paging links.
    if (new URL(url).origin !== new URL(graphBase()).origin)
      throw new AppError('קישור דפדוף לא צפוי מ-Microsoft');
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, ...headers },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) {
      throw new UpstreamError(`Microsoft Graph → HTTP ${res.status}`, res.status);
    }
    return res.json();
  };
  const all = async (path) => {
    const out = [];
    let next = path;
    for (let page = 0; next && page < MAX_PAGES; page++) {
      const body = await get(next);
      out.push(...(body.value ?? []));
      next = body['@odata.nextLink'];
    }
    return out;
  };
  return { get, all };
}

// Graph events -> the app's event shape (without `people`).
export function toEvents(items) {
  const events = [];
  for (const e of items) {
    if (e.isCancelled || e.showAs === 'free') continue;
    // Private meetings keep their time but not their subject, also when Graph would hand it over.
    const hidden = e.sensitivity === 'private' || e.sensitivity === 'confidential';
    const title = hidden ? 'פגישה פרטית' : e.subject || 'תפוס';
    // Asked for only on my own calendar: the agenda and who is invited, for the meeting briefing.
    const description = hidden ? '' : String(e.bodyPreview ?? '').trim();
    const invited = hidden
      ? []
      : (e.attendees ?? []).map((a) => ({
          name: a.emailAddress?.name ?? '',
          email: String(a.emailAddress?.address ?? '').toLowerCase(),
        }));
    const base = {
      title,
      type: /1[- ]?on[- ]?1|1:1|אחד על אחד/i.test(title) ? 'oneonone' : 'meeting',
      ...(description && { description }),
      ...(invited.length && { invited }),
    };
    const push = (date, start, end) =>
      events.push({ id: `${e.id}-${date}`, date, start, end, ...base });
    if (e.isAllDay) {
      const first = e.start.dateTime.slice(0, 10);
      const last = e.end.dateTime.slice(0, 10); // exclusive
      for (let d = first; d === first || d < last; d = shiftDays(d, 1)) push(d, '00:00', '23:59');
      continue;
    }
    // Times arrive in UTC, without a zone suffix.
    const a = local(`${e.start.dateTime.slice(0, 19)}Z`);
    const b = local(`${e.end.dateTime.slice(0, 19)}Z`);
    for (let d = a.date; d <= b.date; d = shiftDays(d, 1)) {
      const start = d === a.date ? a.time : '00:00';
      const end = d === b.date ? b.time : '23:59';
      if (end > start) push(d, start, end);
    }
  }
  return events.sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
}

// `emails` are team members whose calendar is worth asking for even if it is not in my calendar list.
export async function fetchMicrosoft(
  cfg,
  {
    emails = [],
    onRefreshToken,
  }: { emails?: string[]; onRefreshToken?: (token: string) => void } = {}
) {
  const graph = graphClient(await accessToken(cfg, onRefreshToken));
  const me = await graph.get('/me');
  const account = String(me.mail || me.userPrincipalName || '').toLowerCase();

  const FIELDS = 'subject,start,end,isAllDay,isCancelled,showAs,sensitivity';
  const range = {
    startDateTime: `${shiftDays(today(), -PAST_DAYS)}T00:00:00Z`,
    endDateTime: `${shiftDays(today(), FUTURE_DAYS)}T23:59:59Z`,
    $top: '200',
  };
  const eventsOf = async (path, fields = FIELDS) =>
    toEvents(
      await graph.all(`${path}/calendarView?${new URLSearchParams({ ...range, $select: fields })}`)
    );

  const list = await graph.all('/me/calendars?$top=100');
  const mine =
    list.find((c) => c.isDefaultCalendar) ??
    list.find((c) => c.owner?.address?.toLowerCase() === account);
  const own = mine
    ? await eventsOf(
        `/me/calendars/${encodeURIComponent(mine.id)}`,
        `${FIELDS},attendees,bodyPreview`
      )
    : [];

  const calendars = [];
  const byEmail = {};
  for (const c of list) {
    const email = String(c.owner?.address ?? '').toLowerCase();
    if (!email || email === account) continue;
    const entry = { name: c.name, owner: c.owner.name || email, email, error: null };
    try {
      const events = await eventsOf(`/me/calendars/${encodeURIComponent(c.id)}`);
      byEmail[email] = [...(byEmail[email] ?? []), ...events];
    } catch (err) {
      entry.error = err.message;
    }
    calendars.push(entry);
  }

  // A shared primary calendar is not always listed; ask for it directly.
  for (const email of new Set(emails.map((e) => e.toLowerCase()))) {
    if (email === account || byEmail[email]) continue;
    try {
      byEmail[email] = await eventsOf(`/users/${encodeURIComponent(email)}/calendar`);
    } catch (err) {
      // Not shared with me (or not reachable from this account).
      if (![400, 401, 403, 404].includes(err.upstreamStatus)) throw err;
    }
  }

  return { account, calendars, own, byEmail };
}

// Mail is read on demand for the Outlook agent and never stored on disk.
const MAIL_FIELDS = 'id,subject,from,receivedDateTime,isRead';
const sender = (m) => ({
  name: m.from?.emailAddress?.name ?? '',
  email: m.from?.emailAddress?.address ?? '',
});
const received = (m) => (m.receivedDateTime ? local(m.receivedDateTime) : { date: '', time: '' });

export async function mailbox(cfg, onRefreshToken) {
  const graph = graphClient(await accessToken(cfg, onRefreshToken));
  const get = (path: string, headers?: Record<string, string>) =>
    graph.get(path, headers).catch((err) => {
      if (err.upstreamStatus === 403)
        throw new AppError(
          'אין הרשאה לקרוא מיילים. נתקו את Microsoft בהגדרות החיבורים והתחברו מחדש.'
        );
      throw err;
    });
  return {
    // Graph cannot combine a text search with sorting or filtering, so unread is filtered here.
    async list({ search = '', unreadOnly = false, limit = 25 }) {
      const query = new URLSearchParams({
        $select: `${MAIL_FIELDS},bodyPreview`,
        $top: unreadOnly ? '100' : String(limit),
      });
      if (search) query.set('$search', `"${search.replace(/["\\]/g, ' ')}"`);
      else query.set('$orderby', 'receivedDateTime desc');
      const { value = [] } = await get(`/me/mailFolders/inbox/messages?${query}`);
      return value
        .filter((m) => !unreadOnly || !m.isRead)
        .slice(0, limit)
        .map((m) => ({
          id: m.id,
          from: sender(m),
          subject: m.subject ?? '',
          ...received(m),
          unread: !m.isRead,
          preview: m.bodyPreview ?? '',
        }));
    },
    async read(id) {
      const m = await get(
        `/me/messages/${encodeURIComponent(id)}?$select=${MAIL_FIELDS},toRecipients,ccRecipients,body`,
        {
          Prefer: 'outlook.body-content-type="text"',
        }
      );
      const addresses = (list = []) => list.map((r) => r.emailAddress?.address).filter(Boolean);
      return {
        from: sender(m),
        to: addresses(m.toRecipients),
        cc: addresses(m.ccRecipients),
        subject: m.subject ?? '',
        ...received(m),
        body: String(m.body?.content ?? '').slice(0, 8000),
      };
    },
  };
}

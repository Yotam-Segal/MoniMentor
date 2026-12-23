// The organization's own Exchange server, through its web services (EWS), as the current Windows user. Read-only:
// my calendar and mail, and of other people only what Outlook shows when a meeting is planned with them.
import { AppError, UpstreamError } from '@server/core/errors.ts';
import { serverAddress } from '@server/core/orgHttp.ts';
import { postWithWindows, type WindowsPost } from '@server/core/windowsAuth.ts';
import { at, escapeXml, findAll, parseXml, textAt, type XmlNode } from '@server/core/xml.ts';
import { toEvents } from './microsoft.ts';
import { local, shiftDays, today } from './util.ts';

const PAST_DAYS = 30;
const FUTURE_DAYS = 90;
const WINDOW_DAYS = 30; // Exchange returns up to 1000 meetings, or 42 days of availability, per request
const ITEMS_PER_REQUEST = 50;
const PEOPLE_PER_REQUEST = 50;
const MAX_DESCRIPTION = 1000;
const MAX_MAIL_BODY = 8000;

export type ExchangeConfig = { url: string; email: string };
type AppEvent = ReturnType<typeof toEvents>[number];
/** The same shape as Microsoft's data, so that the rest of the app does not care which one is connected. */
export type ExchangeData = {
  account: string;
  /** EWS has no list of the calendars that were shared with me. */
  calendars: [];
  own: AppEvent[];
  /** Whoever's times could be read, by e-mail address. */
  byEmail: Record<string, AppEvent[]>;
};

let post: WindowsPost = postWithWindows;
/** For the tests: replaces the requests to the server; without an argument, brings them back. */
export function setPost(replacement: WindowsPost = postWithWindows): void {
  post = replacement;
}

/** The address of the web services, from whatever address of the server was typed. */
export function servicesAddress(typed: string): string {
  const address = serverAddress(typed, 'Exchange');
  return /\.asmx$/i.test(address) ? address : `${new URL(address).origin}/EWS/Exchange.asmx`;
}

// ---- Requests ----

const envelope = (request: string) => `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="http://schemas.microsoft.com/exchange/services/2006/types" xmlns:m="http://schemas.microsoft.com/exchange/services/2006/messages">
<soap:Header><t:RequestServerVersion Version="Exchange2013"/></soap:Header>
<soap:Body>${request}</soap:Body>
</soap:Envelope>`;

const PROBLEMS: Record<string, string> = {
  ErrorAccessDenied: 'Exchange לא מאפשר למשתמש שלכם את הגישה הזאת',
  ErrorItemNotFound: 'הפריט לא נמצא ב-Exchange',
  ErrorInvalidIdMalformed: 'הפריט לא נמצא ב-Exchange',
  ErrorNonExistentMailbox: 'למשתמש ה-Windows שלכם אין תיבת דואר בשרת הזה',
  ErrorMissingEmailAddress: 'למשתמש ה-Windows שלכם אין תיבת דואר בשרת הזה',
  ErrorInvalidServerVersion: 'גרסת ה-Exchange ישנה מדי: נדרשת 2013 ומעלה',
  ErrorServerBusy: 'שרת ה-Exchange עמוס. נסו שוב בעוד כמה דקות',
};
const problemOf = (code: string) =>
  new AppError(PROBLEMS[code] ?? `Exchange החזיר שגיאה (${code || 'לא ידועה'})`, 502);

function readAnswer({ status, body }: { status: number; body: string }): XmlNode {
  if (status === 401)
    throw new UpstreamError('Exchange לא קיבל את ההתחברות עם משתמש ה-Windows', status);
  if (status === 403)
    throw new UpstreamError('למשתמש שלכם אין הרשאה לשירותי Exchange (EWS)', status);
  const root = parseXml(body);
  if (root?.name !== 'Envelope') {
    if (status >= 500) throw new UpstreamError(`Exchange → HTTP ${status}`, status);
    throw new AppError('בכתובת הזאת אין שירותי Exchange (EWS). בדקו את כתובת השרת', 502);
  }
  const [fault] = findAll(root, 'Fault');
  if (fault) {
    const code = findAll(fault, 'ResponseCode')[0]?.text ?? textAt(fault, 'faultcode');
    throw problemOf(code.slice(code.indexOf(':') + 1));
  }
  return root;
}

// All of them go in one sign-in, one after the other.
async function send(url: string, requests: string[]): Promise<XmlNode[]> {
  if (!requests.length) return [];
  return (await post(url, requests.map(envelope))).map(readAnswer);
}

// The answer to each folder or item that was asked for.
const messagesOf = (answer: XmlNode) =>
  findAll(answer, 'ResponseMessages').flatMap(({ children }) => children);

function requireSuccess(message: XmlNode | undefined): XmlNode {
  if (!message || message.attributes.ResponseClass === 'Error')
    throw problemOf(textAt(message, 'ResponseCode'));
  return message;
}

const chunks = <T>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, index) =>
    list.slice(index * size, (index + 1) * size)
  );

const fields = (...names: string[]) =>
  `<t:AdditionalProperties>${names.map((name) => `<t:FieldURI FieldURI="${name}"/>`).join('')}</t:AdditionalProperties>`;

const itemsRequest = (ids: string[], properties: string) => `<m:GetItem>
<m:ItemShape><t:BaseShape>IdOnly</t:BaseShape><t:BodyType>Text</t:BodyType>${properties}</m:ItemShape>
<m:ItemIds>${ids.map((id) => `<t:ItemId Id="${escapeXml(id)}"/>`).join('')}</m:ItemIds></m:GetItem>`;

const personOf = (mailbox: XmlNode | undefined) => {
  const address = textAt(mailbox, 'EmailAddress').toLowerCase();
  // An address inside the server may come in its internal form ("/o=org/ou=…"), which is of no use here.
  return { name: textAt(mailbox, 'Name'), address: address.includes('@') ? address : '' };
};
const peopleOf = (node: XmlNode | undefined) =>
  findAll(node, 'Mailbox')
    .map(personOf)
    .filter(({ name, address }) => name || address);

// ---- Calendars ----

const windows = () => {
  const last = shiftDays(today(), FUTURE_DAYS);
  const list: { from: string; to: string }[] = [];
  for (let from = shiftDays(today(), -PAST_DAYS); from < last; from = shiftDays(from, WINDOW_DAYS))
    list.push({ from, to: shiftDays(from, WINDOW_DAYS) });
  return list;
};

const calendarRequest = ({
  from,
  to,
}: {
  from: string;
  to: string;
}) => `<m:FindItem Traversal="Shallow">
<m:ItemShape><t:BaseShape>IdOnly</t:BaseShape>${fields(
  'item:Subject',
  'item:Sensitivity',
  'calendar:Start',
  'calendar:End',
  'calendar:IsAllDayEvent',
  'calendar:LegacyFreeBusyStatus',
  'calendar:IsCancelled'
)}</m:ItemShape>
<m:CalendarView MaxEntriesReturned="1000" StartDate="${from}T00:00:00Z" EndDate="${to}T00:00:00Z"/>
<m:ParentFolderIds><t:DistinguishedFolderId Id="calendar"/></m:ParentFolderIds></m:FindItem>`;

const uniqueById = <T extends { id: string }>(list: T[]): T[] => [
  ...new Map(list.map((item) => [item.id, item])).values(),
];

async function ownEvents(url: string, account: string): Promise<AppEvent[]> {
  const answers = await send(url, windows().map(calendarRequest));
  const found = answers.flatMap((answer) =>
    findAll(requireSuccess(messagesOf(answer)[0]), 'CalendarItem')
  );
  const items = uniqueById(
    found.map((item) => ({ id: at(item, 'ItemId')?.attributes.Id ?? '', item }))
  );

  // The list has no agenda and no invited people; those are asked for by item, for the meeting briefing.
  const open = items.filter(({ item }) => !isHidden(textAt(item, 'Sensitivity')));
  const properties = fields(
    'item:Body',
    'calendar:Organizer',
    'calendar:RequiredAttendees',
    'calendar:OptionalAttendees'
  );
  const detailAnswers = await send(
    url,
    chunks(open, ITEMS_PER_REQUEST).map((part) =>
      itemsRequest(
        part.map(({ id }) => id),
        properties
      )
    )
  );
  // A meeting that was deleted meanwhile has an error in place of its details.
  const details = new Map(
    detailAnswers
      .flatMap((answer) => findAll(answer, 'CalendarItem'))
      .map((item) => [at(item, 'ItemId')?.attributes.Id, item])
  );

  return toEvents(
    items.map(({ id, item }) => {
      const detail = details.get(id);
      const attendees = [
        ...peopleOf(at(detail, 'RequiredAttendees')),
        ...peopleOf(at(detail, 'OptionalAttendees')),
      ];
      // Unlike Graph, whoever called the meeting is not among the invited.
      const [organizer] = peopleOf(at(detail, 'Organizer'));
      const missing =
        organizer?.address &&
        organizer.address !== account &&
        !attendees.some(({ address }) => address === organizer.address);
      if (missing) attendees.unshift(organizer);
      const isAllDay = textAt(item, 'IsAllDayEvent') === 'true';
      const time = (name: string) => {
        const instant = new Date(textAt(item, name));
        // A whole day starts at midnight here, which in UTC is still the day before.
        return { dateTime: isAllDay ? local(instant).date : instant.toISOString() };
      };
      return {
        id,
        subject: textAt(item, 'Subject'),
        start: time('Start'),
        end: time('End'),
        isAllDay,
        isCancelled: textAt(item, 'IsCancelled') === 'true',
        showAs: textAt(item, 'LegacyFreeBusyStatus').toLowerCase(),
        sensitivity: textAt(item, 'Sensitivity').toLowerCase(),
        bodyPreview: textAt(detail, 'Body').trim().slice(0, MAX_DESCRIPTION),
        attendees: attendees.map((emailAddress) => ({ emailAddress })),
      };
    })
  );
}
const isHidden = (sensitivity: string) => ['Private', 'Confidential'].includes(sensitivity);

// The times come back in the zone of the request: UTC, with no daylight saving time.
const NO_SHIFT =
  '<t:Bias>0</t:Bias><t:Time>00:00:00</t:Time><t:DayOrder>0</t:DayOrder><t:Month>0</t:Month><t:DayOfWeek>Sunday</t:DayOfWeek>';
const availabilityRequest = (emails: string[], { from, to }: { from: string; to: string }) =>
  `<m:GetUserAvailabilityRequest>
<t:TimeZone><t:Bias>0</t:Bias><t:StandardTime>${NO_SHIFT}</t:StandardTime><t:DaylightTime>${NO_SHIFT}</t:DaylightTime></t:TimeZone>
<m:MailboxDataArray>${emails
    .map(
      (email) =>
        `<t:MailboxData><t:Email><t:Address>${escapeXml(email)}</t:Address></t:Email><t:AttendeeType>Required</t:AttendeeType><t:ExcludeConflicts>false</t:ExcludeConflicts></t:MailboxData>`
    )
    .join('')}</m:MailboxDataArray>
<t:FreeBusyViewOptions><t:TimeWindow><t:StartTime>${from}T00:00:00</t:StartTime><t:EndTime>${to}T00:00:00</t:EndTime></t:TimeWindow><t:MergedFreeBusyIntervalInMinutes>30</t:MergedFreeBusyIntervalInMinutes><t:RequestedView>Detailed</t:RequestedView></t:FreeBusyViewOptions>
</m:GetUserAvailabilityRequest>`;

// What Outlook's scheduling assistant shows: when each person is busy, and the subject only if they allow it.
async function busyTimes(url: string, emails: string[]): Promise<Record<string, AppEvent[]>> {
  const requests = chunks(emails, PEOPLE_PER_REQUEST).flatMap((people) =>
    windows().map((range) => ({ people, range }))
  );
  const answers = await send(
    url,
    requests.map(({ people, range }) => availabilityRequest(people, range))
  );
  const found = new Map<string, Parameters<typeof toEvents>[0]>();
  answers.forEach((answer, index) => {
    const { people } = requests[index];
    findAll(answer, 'FreeBusyResponse').forEach((response, position) => {
      const refused = at(response, 'ResponseMessage')?.attributes.ResponseClass === 'Error';
      const view = textAt(response, 'FreeBusyView', 'FreeBusyViewType');
      if (refused || ['', 'None', 'MergedOnly'].includes(view)) return;
      const email = people[position];
      const events = findAll(response, 'CalendarEvent').map((event) => {
        const [start, end] = [textAt(event, 'StartTime'), textAt(event, 'EndTime')];
        const subject = textAt(event, 'CalendarEventDetails', 'Subject');
        const isPrivate = textAt(event, 'CalendarEventDetails', 'IsPrivate') === 'true';
        return {
          id: `${email}-${start}-${end}-${subject}`,
          subject,
          start: { dateTime: start },
          end: { dateTime: end },
          showAs: textAt(event, 'BusyType').toLowerCase(),
          sensitivity: isPrivate ? 'private' : 'normal',
        };
      });
      found.set(email, [...(found.get(email) ?? []), ...events]);
    });
  });
  return Object.fromEntries(
    [...found].map(([email, events]) => [email, toEvents(uniqueById(events))])
  );
}

/** My calendar, and when the people at `emails` are busy. */
export async function fetchExchange(
  cfg: ExchangeConfig,
  { emails = [] }: { emails?: string[] } = {}
): Promise<ExchangeData> {
  const url = servicesAddress(cfg.url);
  const account = cfg.email.trim().toLowerCase();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(account)) throw new AppError('כתובת המייל לא תקינה');
  const own = await ownEvents(url, account);
  const others = [...new Set(emails.map((email) => email.toLowerCase()))].filter(
    (email) => email !== account
  );
  // An organization may close this service. My own calendar is still worth having.
  const byEmail = await busyTimes(url, others).catch((err) => {
    console.error('[exchange availability]', err.message);
    return {};
  });
  return { account, calendars: [], own, byEmail };
}

// ---- Mail: read on demand for the Outlook agent and never stored on disk. ----

const MAIL_FIELDS = ['item:Subject', 'message:From', 'item:DateTimeReceived', 'message:IsRead'];
const sender = (message: XmlNode) => {
  const { name, address } = personOf(at(message, 'From', 'Mailbox'));
  return { name, email: address };
};
const received = (message: XmlNode) => {
  const time = textAt(message, 'DateTimeReceived');
  return time ? local(time) : { date: '', time: '' };
};

type MailSummary = {
  id: string;
  from: { name: string; email: string };
  subject: string;
  date: string;
  time: string;
  unread: boolean;
  preview: string;
};
type Mail = Pick<MailSummary, 'from' | 'subject' | 'date' | 'time'> & {
  to: string[];
  cc: string[];
  body: string;
};
type ExchangeMailbox = {
  list: (query: {
    search?: string;
    unreadOnly?: boolean;
    limit?: number;
  }) => Promise<MailSummary[]>;
  read: (id: string) => Promise<Mail>;
};

/** The inbox. Reading a message here does not mark it as read. */
export function exchangeMailbox(cfg: ExchangeConfig): ExchangeMailbox {
  const url = servicesAddress(cfg.url);
  return {
    async list({ search = '', unreadOnly = false, limit = 25 }) {
      const words = search.replace(/["\\]/g, ' ').trim();
      // Exchange cannot combine a text search with a filter, so unread is filtered here, as with Microsoft.
      const query = `<m:FindItem Traversal="Shallow">
<m:ItemShape><t:BaseShape>IdOnly</t:BaseShape>${fields(...MAIL_FIELDS, 'item:Preview')}</m:ItemShape>
<m:IndexedPageItemView MaxEntriesReturned="${unreadOnly ? 100 : limit}" Offset="0" BasePoint="Beginning"/>
<m:SortOrder><t:FieldOrder Order="Descending"><t:FieldURI FieldURI="item:DateTimeReceived"/></t:FieldOrder></m:SortOrder>
<m:ParentFolderIds><t:DistinguishedFolderId Id="inbox"/></m:ParentFolderIds>
${words ? `<m:QueryString>"${escapeXml(words)}"</m:QueryString>` : ''}</m:FindItem>`;
      const [answer] = await send(url, [query]);
      const items = findAll(requireSuccess(messagesOf(answer)[0]), 'Items')[0]?.children ?? [];
      return items
        .map((message) => ({
          id: at(message, 'ItemId')?.attributes.Id ?? '',
          from: sender(message),
          subject: textAt(message, 'Subject'),
          ...received(message),
          unread: textAt(message, 'IsRead') === 'false',
          preview: textAt(message, 'Preview'),
        }))
        .filter(({ unread }) => !unreadOnly || unread)
        .slice(0, limit);
    },
    async read(id) {
      const properties = fields(
        ...MAIL_FIELDS,
        'message:ToRecipients',
        'message:CcRecipients',
        'item:Body'
      );
      const [answer] = await send(url, [itemsRequest([id], properties)]);
      const message = findAll(requireSuccess(messagesOf(answer)[0]), 'Items')[0]?.children[0];
      if (!message) throw problemOf('ErrorItemNotFound');
      const addresses = (field: string) =>
        peopleOf(at(message, field)).map(({ name, address }) => address || name);
      return {
        from: sender(message),
        to: addresses('ToRecipients'),
        cc: addresses('CcRecipients'),
        subject: textAt(message, 'Subject'),
        ...received(message),
        body: textAt(message, 'Body').slice(0, MAX_MAIL_BODY),
      };
    },
  };
}

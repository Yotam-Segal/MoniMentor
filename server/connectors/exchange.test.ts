// Exchange against made-up answers of its web services, and how its data reaches the calendars and the drafts.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { outlookSources } from '@server/agents/outlookAgent.ts';
import { ME_ID, team, writeLive } from '@server/core/data.ts';
import { getEvents, hasCalendar } from '@server/people/events.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import { exchangeMailbox, fetchExchange, servicesAddress, setPost } from './exchange.ts';
import {
  activateOutlook,
  changeMode,
  connect,
  connectionStatus,
  disconnect,
  disconnectAll,
  syncAll,
} from './sync.ts';
import { shiftDays, today } from './util.ts';

const CONFIG = { url: 'https://mail.org.il', email: 'Me@org.il' };
const DAY = shiftDays(today(), 3);

const soap = (body: string) =>
  `<?xml version="1.0"?><s:Envelope xmlns:s="s"><s:Header/><s:Body>${body}</s:Body></s:Envelope>`;
const success = (content: string) =>
  `<m:R><m:ResponseMessages><m:RMessage ResponseClass="Success"><m:ResponseCode>NoError</m:ResponseCode>${content}</m:RMessage></m:ResponseMessages></m:R>`;
const failure = (code: string) =>
  `<m:R><m:ResponseMessages><m:RMessage ResponseClass="Error"><m:MessageText>x</m:MessageText><m:ResponseCode>${code}</m:ResponseCode></m:RMessage></m:ResponseMessages></m:R>`;

const meeting = (id: string, subject: string, start: string, end: string, more = '') =>
  `<t:CalendarItem><t:ItemId Id="${id}" ChangeKey="c"/><t:Subject>${subject}</t:Subject>${more}<t:Start>${start}</t:Start><t:End>${end}</t:End></t:CalendarItem>`;
const mailbox = (name: string, address: string) =>
  `<t:Mailbox><t:Name>${name}</t:Name><t:EmailAddress>${address}</t:EmailAddress></t:Mailbox>`;

// Israel is ahead of UTC all year, so a whole day starts there on the evening before.
const midnight = (date: string) =>
  [22, 21]
    .map((hour) => `${shiftDays(date, -1)}T${hour}:00:00Z`)
    .find(
      (time) =>
        new Date(time).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem' }) === '00:00:00'
    );
const MEETINGS = () =>
  [
    meeting('a/1+=', 'תכנון &amp; תקציב', `${DAY}T08:00:00Z`, `${DAY}T09:00:00Z`),
    meeting(
      'secret',
      'שיחה אישית',
      `${DAY}T10:00:00Z`,
      `${DAY}T10:30:00Z`,
      '<t:Sensitivity>Private</t:Sensitivity>'
    ),
    meeting(
      'free',
      'תזכורת',
      `${DAY}T11:00:00Z`,
      `${DAY}T12:00:00Z`,
      '<t:LegacyFreeBusyStatus>Free</t:LegacyFreeBusyStatus>'
    ),
    meeting(
      'day',
      'יום גיבוש',
      midnight(DAY) ?? '',
      midnight(shiftDays(DAY, 1)) ?? '',
      '<t:IsAllDayEvent>true</t:IsAllDayEvent>'
    ),
  ].join('');
const DETAILS = `<m:Items><t:CalendarItem><t:ItemId Id="a/1+="/><t:Body BodyType="Text"> סדר יום </t:Body><t:Organizer>${mailbox('דנה', 'Dana@org.il')}</t:Organizer><t:RequiredAttendees><t:Attendee>${mailbox('אני', 'me@org.il')}</t:Attendee><t:Attendee>${mailbox('חדר 4', '/O=ORG/CN=ROOM4')}</t:Attendee></t:RequiredAttendees></t:CalendarItem></m:Items>`;

const busy = (events: string) =>
  `<m:FreeBusyResponse><m:ResponseMessage ResponseClass="Success"/><m:FreeBusyView><t:FreeBusyViewType>Detailed</t:FreeBusyViewType><t:CalendarEventArray>${events}</t:CalendarEventArray></m:FreeBusyView></m:FreeBusyResponse>`;
const REFUSED =
  '<m:FreeBusyResponse><m:ResponseMessage ResponseClass="Error"><m:ResponseCode>ErrorMailRecipientNotFound</m:ResponseCode></m:ResponseMessage></m:FreeBusyResponse>';
const busyEvent = (hour: string, details = '') =>
  `<t:CalendarEvent><t:StartTime>${DAY}T${hour}:00:00</t:StartTime><t:EndTime>${DAY}T${hour}:30:00</t:EndTime><t:BusyType>Busy</t:BusyType>${details}</t:CalendarEvent>`;

const MAILS = `<m:RootFolder><t:Items>
<t:Message><t:ItemId Id="m1"/><t:Subject>דוח</t:Subject><t:DateTimeReceived>2026-01-05T08:00:00Z</t:DateTimeReceived><t:Preview>שלום</t:Preview><t:From>${mailbox('דנה', 'dana@org.il')}</t:From><t:IsRead>false</t:IsRead></t:Message>
<t:MeetingRequest><t:ItemId Id="m2"/><t:Subject>זימון</t:Subject><t:DateTimeReceived>2026-01-04T08:00:00Z</t:DateTimeReceived><t:IsRead>true</t:IsRead></t:MeetingRequest>
</t:Items></m:RootFolder>`;
const MAIL = `<m:Items><t:Message><t:ItemId Id="m1"/><t:Subject>דוח</t:Subject><t:Body BodyType="Text">גוף ההודעה</t:Body><t:DateTimeReceived>2026-01-05T08:00:00Z</t:DateTimeReceived><t:ToRecipients>${mailbox('אני', 'me@org.il')}</t:ToRecipients><t:From>${mailbox('דנה', 'dana@org.il')}</t:From></t:Message></m:Items>`;

let sent: string[];
let availability: string;

function answer(request: string): string {
  if (request.includes('GetUserAvailabilityRequest')) return soap(availability);
  if (request.includes('CalendarView'))
    return soap(success(`<m:RootFolder><t:Items>${MEETINGS()}</t:Items></m:RootFolder>`));
  if (request.includes('Id="inbox"')) return soap(success(MAILS));
  if (request.includes('message:ToRecipients')) return soap(success(MAIL));
  return soap(success(DETAILS));
}

beforeEach(() => {
  startClean();
  sent = [];
  availability = `<m:GetUserAvailabilityResponse><m:FreeBusyResponseArray>${busy(
    busyEvent('06') +
      busyEvent(
        '07',
        '<t:CalendarEventDetails><t:Subject>סקירה</t:Subject><t:IsPrivate>false</t:IsPrivate></t:CalendarEventDetails>'
      ) +
      busyEvent(
        '08',
        '<t:CalendarEventDetails><t:Subject>רופא</t:Subject><t:IsPrivate>true</t:IsPrivate></t:CalendarEventDetails>'
      )
  )}${REFUSED}</m:FreeBusyResponseArray></m:GetUserAvailabilityResponse>`;
  setPost(async (_url, bodies) => {
    sent.push(...bodies);
    return bodies.map((body) => ({ status: 200, body: answer(body) }));
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  disconnectAll();
  setPost();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('my calendar comes with the agenda and the invited, each meeting once', async () => {
  const { own, account } = await fetchExchange(CONFIG);
  expect(account).toBe('me@org.il');
  expect(own.map(({ title }) => title)).toEqual(['יום גיבוש', 'תכנון & תקציב', 'פגישה פרטית']);
  expect(own[0]).toMatchObject({ date: DAY, start: '00:00', end: '23:59' });
  expect(own[1]).toMatchObject({
    date: DAY,
    description: 'סדר יום',
    invited: [
      { name: 'דנה', email: 'dana@org.il' },
      { name: 'אני', email: 'me@org.il' },
      { name: 'חדר 4', email: '' },
    ],
  });
  // The details of a private meeting are not even asked for.
  expect(sent.some((request) => request.includes('Id="secret"'))).toBe(false);
});

test('of others only what they allow is shown', async () => {
  const emails = ['Dana@org.il', 'gone@org.il', 'me@org.il'];
  const { byEmail } = await fetchExchange(CONFIG, { emails });
  expect(Object.keys(byEmail)).toEqual(['dana@org.il']);
  expect(byEmail['dana@org.il'].map(({ title }) => title)).toEqual([
    'תפוס',
    'סקירה',
    'פגישה פרטית',
  ]);
});

test('without the availability service my own calendar still arrives', async () => {
  availability =
    '<s:Fault><faultcode>s:Client</faultcode><detail><e:ResponseCode>ErrorAccessDenied</e:ResponseCode></detail></s:Fault>';
  const data = await fetchExchange(CONFIG, { emails: ['dana@org.il'] });
  expect(data.byEmail).toEqual({});
  expect(data.own).toHaveLength(3);
});

test('once connected, the calendars and the drafts are of the organization', async () => {
  expect(connectionStatus().outlookDrafts.mail).toContain('outlook.live.com');
  const people = [
    { accountId: 'me', name: 'אני', email: 'me@org.il' },
    { accountId: 'dana', name: 'דנה', email: 'dana@org.il' },
    { accountId: 'gone', name: 'גיל', email: 'gone@org.il' },
  ];
  const data = { me: 'me', people, sprints: [], tickets: [], projects: [] };
  writeLive('jira', { syncedAt: '2026-12-01T00:00:00Z', data });
  const status = await connect('exchange', CONFIG);
  expect(status.outlookDrafts.mail).toBe('https://mail.org.il/owa/?path=/mail/action/compose');
  changeMode('live');
  expect(team).toHaveLength(3);
  expect(getEvents(ME_ID, DAY, DAY)).toHaveLength(3);
  expect(getEvents('dana', DAY, DAY)).toHaveLength(3);
  expect(hasCalendar('gone')).toBe(false);
});

test('several ways to Outlook can be saved, and the chosen one is in use', async () => {
  const active = () =>
    connectionStatus()
      .sources.filter((s) => s.isOutlook && s.isActive)
      .map((s) => s.id);
  const ics = `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:${DAY.replace(/-/g, '')}T080000Z\r\nDTEND:${DAY.replace(/-/g, '')}T090000Z\r\nSUMMARY:from the link\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  vi.stubGlobal('fetch', async () => new Response(ics));
  await connect('calendar', { url: 'https://example.org/calendar.ics' });
  changeMode('live');
  await expectRefusal(() => activateOutlook('exchange'), 'קודם צריך להתחבר');

  // What was just connected is what the user wants to see.
  await connect('exchange', CONFIG);
  expect(active()).toEqual(['exchange']);
  expect(getEvents(ME_ID, DAY, DAY)).toHaveLength(3);
  expect(outlookSources()).toEqual({ calendar: true, mail: true });

  // Back to the link, with nothing typed again. Mail and the drafts follow the choice.
  await activateOutlook('calendar');
  expect(active()).toEqual(['calendar']);
  expect(getEvents(ME_ID, DAY, DAY).map(({ title }) => title)).toEqual(['from the link']);
  expect(outlookSources()).toEqual({ calendar: true, mail: false });
  expect(connectionStatus().outlookDrafts.mail).toContain('outlook.live.com');

  // The one not in use is not read in a sync.
  sent = [];
  await syncAll();
  expect(sent).toEqual([]);

  // Disconnecting the one in use leaves the other.
  await disconnect('calendar');
  expect(active()).toEqual(['exchange']);
  await expectRefusal(() => activateOutlook('jira'), 'לא מוכר');
});

test('mail is listed, filtered, searched and read', async () => {
  const box = exchangeMailbox(CONFIG);
  expect(await box.list({})).toHaveLength(2);
  const unread = await box.list({ search: 'דוח "<רבעוני>', unreadOnly: true });
  expect(unread).toEqual([
    {
      id: 'm1',
      from: { name: 'דנה', email: 'dana@org.il' },
      subject: 'דוח',
      date: '2026-01-05',
      time: '10:00',
      unread: true,
      preview: 'שלום',
    },
  ]);
  expect(sent.at(-1)).toContain('<m:QueryString>"דוח  &lt;רבעוני&gt;"</m:QueryString>');
  expect(await box.read('"/><x')).toMatchObject({ to: ['me@org.il'], body: 'גוף ההודעה' });
  expect(sent.at(-1)).toContain('Id="&quot;/&gt;&lt;x"');
});

test('problems are explained', async () => {
  const reply = (status: number, body = '') => setPost(async () => [{ status, body }]);
  const box = exchangeMailbox(CONFIG);
  reply(401);
  await expectRefusal(() => box.list({}), 'משתמש ה-Windows');
  reply(200, '<!doctype html><title>Outlook</title>');
  await expectRefusal(() => box.list({}), 'EWS', 502);
  reply(200, soap(failure('ErrorItemNotFound')));
  await expectRefusal(() => box.read('x'), 'לא נמצא', 502);
  await expectRefusal(() => fetchExchange({ ...CONFIG, email: 'me' }), 'כתובת המייל');
  await expectRefusal(() => fetchExchange({ ...CONFIG, url: 'http://mail.org.il' }), 'https');
});

test('the address of the services is found from the one of Outlook', () => {
  const services = 'https://mail.org.il/EWS/Exchange.asmx';
  for (const typed of ['https://mail.org.il', 'https://mail.org.il/owa/', services])
    expect(servicesAddress(typed)).toBe(services);
});

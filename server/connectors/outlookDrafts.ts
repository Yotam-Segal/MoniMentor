// Where drafts of meetings and mails open: Outlook on the web, of the organization while its Exchange is in use.
import type { OutlookDrafts } from '@shared/types.ts';
import { activeOutlook } from '@server/core/data.ts';
import { getConfig } from './config.ts';
import { servicesAddress } from './exchange.ts';

/** The start of each link; the fields of the draft are added to it as `&name=value`. */
export function outlookDrafts(): OutlookDrafts {
  const url = activeOutlook() === 'exchange' && getConfig().exchange?.url;
  if (!url)
    return {
      meeting:
        'https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent',
      mail: 'https://outlook.live.com/mail/0/deeplink/compose?',
    };
  const { origin } = new URL(servicesAddress(url));
  return {
    meeting: `${origin}/owa/?path=/calendar/action/compose&rru=addevent`,
    mail: `${origin}/owa/?path=/mail/action/compose`,
  };
}

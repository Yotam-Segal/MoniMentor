// The briefings of all of today's meetings at once, for a scheduled task: each is kept with its meeting, and one
// short document leads to them.
import { ME_ID, MODE, REPORT_DATE } from '@server/core/data.ts';
import { AppError } from '@server/core/errors.ts';
import { local } from '@server/connectors/util.ts';
import { hasCalendar } from '@server/people/events.ts';
import { meetingRecords } from '@server/people/meetingRecords.ts';
import { generateBriefing, listMeetings } from './meetingPrep.ts';
import type { MeetingListItem } from '@shared/types.ts';

/** More than this in one day is left to be prepared by hand: each briefing is a call to the model. */
const MAX_BRIEFINGS = 8;
// Entries that hide what they are about, so there is nothing to prepare.
const HIDDEN_TITLES = ['פגישה פרטית', 'תפוס'];

const isAllDay = (m: MeetingListItem): boolean => m.start === '00:00' && m.end === '23:59';
// The mock data stays on one fixed day, so there the clock says nothing about its meetings.
const isOver = (m: MeetingListItem): boolean => MODE === 'live' && m.end <= local(new Date()).time;

const meetingsToPrepare = (): MeetingListItem[] =>
  listMeetings().upcoming.filter(
    (m) => m.date === REPORT_DATE && !isAllDay(m) && !isOver(m) && !HIDDEN_TITLES.includes(m.title)
  );

// The text under one of the briefing's headings.
function sectionOf(markdown: string, heading: string): string {
  const section = markdown.split(/^## /m).find((part) => part.startsWith(heading));
  return section ? section.slice(heading.length).trim() : '';
}

// One already written today is kept. Otherwise it is written anew, with the goal the user gave before.
async function briefingOf(meeting: MeetingListItem): Promise<string> {
  const saved = meetingRecords()[meeting.id]?.briefing;
  const isFresh = saved && local(saved.generatedAt).date === local(new Date()).date;
  return (isFresh ? saved : await generateBriefing(meeting.id, saved?.focus)).markdown;
}

// Parentheses would end the link early.
const addressOf = (id: string): string =>
  encodeURIComponent(id).replace(/\(/g, '%28').replace(/\)/g, '%29');

function summaryOf(meeting: MeetingListItem, briefing: string): string {
  const goals = sectionOf(briefing, 'לצאת עם');
  return [
    sectionOf(briefing, 'בשורה אחת'),
    goals && `**לצאת עם:**\n${goals}`,
    `[לתדריך המלא](#/meeting/${addressOf(meeting.id)})`,
  ]
    .filter(Boolean)
    .join('\n');
}

const headingOf = (m: MeetingListItem): string =>
  `## ${m.start} ${m.title}${m.with.length ? ` (${m.with.join(', ')})` : ''}`;

/** Prepares today's meetings. One that fails is reported in its place and does not stop the others. */
export async function generateDayBriefings(): Promise<string> {
  if (!hasCalendar(ME_ID))
    throw new AppError('היומן שלך לא מחובר. אפשר לחבר אותו בהגדרות החיבורים.');
  const meetings = meetingsToPrepare();
  if (meetings.length === 0) return 'אין היום פגישות שצריך להתכונן אליהן.';

  const chosen = meetings.slice(0, MAX_BRIEFINGS);
  const briefings = await Promise.allSettled(chosen.map(briefingOf));
  const failed = briefings.find((b) => b.status === 'rejected');
  if (failed && briefings.every((b) => b.status === 'rejected')) throw failed.reason;

  const parts = chosen.map((meeting, i) => {
    const briefing = briefings[i];
    if (briefing.status === 'rejected') {
      console.error('[day briefings]', briefing.reason);
      return `${headingOf(meeting)}\nהתדריך לא הוכן. [להכנה ידנית](#/meeting/${addressOf(meeting.id)})`;
    }
    return `${headingOf(meeting)}\n${summaryOf(meeting, briefing.value)}`;
  });
  const left = meetings.slice(MAX_BRIEFINGS);
  if (left.length)
    parts.push(
      `## בלי תדריך\nהוכנו ${MAX_BRIEFINGS} התדריכים הראשונים. נשארו:\n${left.map((m) => `- ${m.start} ${m.title}`).join('\n')}`
    );
  return parts.join('\n\n');
}

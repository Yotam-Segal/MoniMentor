// What is kept about my meetings next to the calendar: the summary I wrote, the last briefing made for each, and
// the tasks found in the summary.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODE } from '@server/core/data.ts';
import { writeFileSafe } from '@server/core/files.ts';
import type { MeetingBriefing, MeetingFollowUp, MeetingNote } from '@shared/types.ts';

type MeetingRecord = {
  note?: MeetingNote;
  briefing?: MeetingBriefing;
  followUps?: MeetingFollowUp[];
};
type MeetingRecords = Record<string, MeetingRecord>;

// Holds real conversations, so the file is git-ignored.
const file = () =>
  process.env.MEETING_PREP_FILE ||
  fileURLToPath(new URL('../data/meeting-prep.local.json', import.meta.url));
// Mock and real meetings are different things, so each data mode keeps its own.
const loadAll = (): Partial<Record<string, MeetingRecords>> =>
  existsSync(file()) ? JSON.parse(readFileSync(file(), 'utf8')) : {};

/** The records of the current data mode, by meeting id. */
export const meetingRecords = (): MeetingRecords => loadAll()[MODE] ?? {};

/** Replaces the given parts of a meeting's record; `undefined` removes a part. */
export function saveMeetingRecord(id: string, change: MeetingRecord): void {
  const all = loadAll();
  const records = all[MODE] ?? {};
  all[MODE] = { ...records, [id]: { ...records[id], ...change } };
  writeFileSafe(file(), JSON.stringify(all, null, 2));
}

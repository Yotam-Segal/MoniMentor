// The API of the meeting preparation screens.
import type { Express, Request, Response } from 'express';
import { llmReady } from '@server/core/llm.ts';
import { isRefusal } from '@server/connectors/jiraWrite.ts';
import { WorkError } from '@server/projects/work.ts';
import { createFollowUp, extractFollowUps, setFollowUpState } from '@server/agents/followUps.ts';
import {
  MeetingPrepError,
  generateBriefing,
  listMeetings,
  meetingPrep,
  saveNote,
} from '@server/agents/meetingPrep.ts';

// Answers with what `build` returns; a mistake of the user is a 400, anything else is logged.
const answer = (build: (req: Request) => unknown) => async (req: Request, res: Response) => {
  try {
    res.json(await build(req));
  } catch (err) {
    const expected = err instanceof MeetingPrepError || err instanceof WorkError || isRefusal(err);
    if (!expected) console.error(err);
    res.status(expected ? 400 : 500).json({ error: err.message });
  }
};

/** Adds the routes under /api/meeting-prep. */
export function meetingPrepRoutes(app: Express): void {
  app.get('/api/meeting-prep', answer(listMeetings));
  app.get(
    '/api/meeting-prep/:id',
    answer((req) => meetingPrep(req.params.id))
  );
  app.put(
    '/api/meeting-prep/:id/note',
    answer((req) => saveNote(req.params.id, req.body?.text))
  );
  app.post(
    '/api/meeting-prep/:id/follow-ups',
    answer((req) => {
      if (!llmReady()) throw new Error('ANTHROPIC_API_KEY חסר בקובץ .env');
      return extractFollowUps(req.params.id);
    })
  );
  app.put(
    '/api/meeting-prep/:id/follow-ups/:followUp',
    answer((req) => setFollowUpState(req.params.id, req.params.followUp, req.body?.state))
  );
  app.post(
    '/api/meeting-prep/:id/follow-ups/:followUp/task',
    answer((req) => createFollowUp(req.params.id, req.params.followUp, req.body ?? {}))
  );
  app.post(
    '/api/meeting-prep/:id/briefing',
    answer((req) => {
      if (!llmReady()) throw new Error('ANTHROPIC_API_KEY חסר בקובץ .env');
      return generateBriefing(req.params.id, req.body?.focus);
    })
  );
}

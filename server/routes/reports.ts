// The API of the documents about a team, and of the ratings of answers.
import type { Express } from 'express';
import { need } from '@server/core/errors.ts';
import { listFeedback, saveFeedback } from '@server/core/feedback.ts';
import { route } from '@server/core/http.ts';
import { computeDaily, dailyTeams, generateDaily } from '@server/agents/daily.ts';
import { generateDigest } from '@server/agents/digest.ts';
import { computeWeekly, generateWeekly } from '@server/agents/weekly.ts';

/** Adds the routes of the daily, the weekly, the digest and the feedback. */
export function reportRoutes(app: Express): void {
  app.get('/api/daily/teams', route(dailyTeams));
  // Numbers only (no LLM), so the charts show up immediately.
  app.get(
    '/api/daily/:teamId/stats',
    route((req) => computeDaily(req.params.teamId))
  );
  app.post(
    '/api/daily',
    route((req) => generateDaily(req.body?.teamId))
  );
  app.get(
    '/api/weekly/:teamId/stats',
    route((req) => computeWeekly(req.params.teamId))
  );
  app.post(
    '/api/weekly',
    route((req) => generateWeekly(req.body?.teamId))
  );
  app.post('/api/digest', route(generateDigest));

  app.get('/api/feedback', route(listFeedback));
  app.post(
    '/api/feedback',
    route((req) => {
      need(saveFeedback(req.body ?? {}), 'משוב לא תקין');
    })
  );
}

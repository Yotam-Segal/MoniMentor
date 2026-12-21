// The API of the org tree, the meetings and the person screens.
import type { Express, Request } from 'express';
import { need } from '@server/core/errors.ts';
import { queryText, route } from '@server/core/http.ts';
import { personSchedule } from '@server/people/availability.ts';
import {
  createMeeting,
  updateMeeting,
  deleteMeeting,
  resetMeeting,
} from '@server/people/meetings.ts';
import { orgTree, personView, meId } from '@server/people/org.ts';
import { pool, placePerson, removePerson, renameTeam, createTeam } from '@server/people/orgEdit.ts';

/** Adds the routes of the org, the meetings and the people. */
export function orgRoutes(app: Express): void {
  app.get(
    '/api/org',
    route(() => orgTree())
  );
  // Org editing. Every successful change answers with the new tree and pool.
  const orgState = () => ({ tree: orgTree(), pool: pool() });
  const orgAction = (change: (req: Request) => void) =>
    route((req) => {
      change(req);
      return orgState();
    });
  app.get('/api/org/pool', route(pool));
  app.put(
    '/api/org/people/:id',
    orgAction((req) => placePerson(req.params.id, req.body?.managerId))
  );
  app.delete(
    '/api/org/people/:id',
    orgAction((req) => removePerson(req.params.id))
  );
  app.put(
    '/api/org/teams/:id',
    orgAction((req) => renameTeam(req.params.id, req.body?.name))
  );
  app.post(
    '/api/org/teams',
    orgAction((req) => createTeam(req.body ?? {}))
  );

  app.post(
    '/api/meetings',
    route((req) => createMeeting(req.body ?? {}))
  );
  app.delete(
    '/api/meetings/:id',
    route((req) => deleteMeeting(req.params.id))
  );
  app.put(
    '/api/meetings/:id',
    route((req) => updateMeeting(req.params.id, req.body ?? {}))
  );
  app.delete(
    '/api/meetings/:id/edit',
    route((req) => resetMeeting(req.params.id))
  );

  const personId = (req: Request) => (req.params.id === 'me' ? meId() : req.params.id);
  const mine = (req: Request) => queryText(req, 'calendar') === 'mine';
  app.get(
    '/api/person/:id/schedule',
    route((req) => {
      const schedule = personSchedule(personId(req), queryText(req, 'week'), { mine: mine(req) });
      need(schedule, 'לא נמצא', 404);
      return schedule;
    })
  );
  app.get(
    '/api/person/:id',
    route((req) => {
      const view = personView(personId(req), { mine: mine(req) });
      need(view, 'לא נמצא', 404);
      return view;
    })
  );
}

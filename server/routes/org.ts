import { personSchedule } from '@server/people/availability.ts';
import {
  createMeeting,
  updateMeeting,
  deleteMeeting,
  resetMeeting,
  MeetingError,
} from '@server/people/meetings.ts';
import { orgTree, personView, meId } from '@server/people/org.ts';
import {
  pool,
  placePerson,
  removePerson,
  renameTeam,
  createTeam,
  OrgError,
} from '@server/people/orgEdit.ts';

export function orgRoutes(app) {
  app.get('/api/org', (_req, res) => res.json(orgTree()));
  // Org editing. Every successful change answers with the new tree and pool.
  const orgState = () => ({ tree: orgTree(), pool: pool() });
  const orgAction = (fn) => (req, res) => {
    try {
      fn(req);
      res.json(orgState());
    } catch (err) {
      if (!(err instanceof OrgError)) console.error(err);
      res.status(err instanceof OrgError ? 400 : 500).json({ error: err.message });
    }
  };
  app.get('/api/org/pool', (_req, res) => res.json(pool()));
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

  const meetingAction = (fn) => (req, res) => {
    try {
      fn(req);
      res.json({ ok: true });
    } catch (err) {
      if (!(err instanceof MeetingError)) console.error(err);
      res.status(err instanceof MeetingError ? 400 : 500).json({ error: err.message });
    }
  };
  app.post(
    '/api/meetings',
    meetingAction((req) => createMeeting(req.body ?? {}))
  );
  app.delete(
    '/api/meetings/:id',
    meetingAction((req) => deleteMeeting(req.params.id))
  );
  app.put(
    '/api/meetings/:id',
    meetingAction((req) => updateMeeting(req.params.id, req.body ?? {}))
  );
  app.delete(
    '/api/meetings/:id/edit',
    meetingAction((req) => resetMeeting(req.params.id))
  );

  app.get('/api/person/:id/schedule', (req, res) => {
    const schedule = personSchedule(
      req.params.id === 'me' ? meId() : req.params.id,
      req.query.week,
      { mine: req.query.calendar === 'mine' }
    );
    if (!schedule) return res.status(404).json({ error: 'לא נמצא' });
    res.json(schedule);
  });
  app.get('/api/person/:id', (req, res) => {
    const view = personView(req.params.id === 'me' ? meId() : req.params.id, {
      mine: req.query.calendar === 'mine',
    });
    if (!view) return res.status(404).json({ error: 'לא נמצא' });
    res.json(view);
  });
}

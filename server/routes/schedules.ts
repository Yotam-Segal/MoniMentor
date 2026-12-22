// The API of the scheduled tasks and the documents they made.
import type { Express, Request } from 'express';
import type { SchedulesData } from '@shared/types.ts';
import { route } from '@server/core/http.ts';
import {
  createSchedule,
  deleteSchedule,
  listSchedules,
  markRead,
  readyDocuments,
  resultsOf,
  runSchedule,
  updateSchedule,
} from '@server/agents/scheduler.ts';

// A change that answers with the new list.
const change = (apply: (req: Request) => void) =>
  route((req): SchedulesData => {
    apply(req);
    return listSchedules();
  });

/** Adds the routes under /api/schedules. */
export function scheduleRoutes(app: Express): void {
  app.get('/api/schedules', route(listSchedules));
  app.get('/api/schedules/ready', route(readyDocuments));
  app.put(
    '/api/schedules/:id/read',
    route((req) => markRead(req.params.id, req.body?.at))
  );
  app.post(
    '/api/schedules',
    route((req) => ({ id: createSchedule(req.body) }))
  );
  app.put(
    '/api/schedules/:id',
    change((req) => updateSchedule(req.params.id, req.body))
  );
  app.delete(
    '/api/schedules/:id',
    change((req) => deleteSchedule(req.params.id))
  );
  app.post(
    '/api/schedules/:id/run',
    route((req) => runSchedule(req.params.id))
  );
  app.get(
    '/api/schedules/:id/results',
    route((req) => resultsOf(req.params.id))
  );
}

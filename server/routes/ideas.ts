// The API of the idea screen, step by step.
import type { Express } from 'express';
import { route } from '@server/core/http.ts';
import {
  createIdeaPlan,
  ideaCapacity,
  ideaOptions,
  proposeAssignees,
  proposeProject,
  proposeTasks,
} from '@server/agents/ideaAgent.ts';

/** Adds the routes under /api/idea. */
export function ideaRoutes(app: Express): void {
  app.get('/api/idea/options', route(ideaOptions));
  app.post(
    '/api/idea/project',
    route((req) => proposeProject(req.body ?? {}))
  );
  app.post(
    '/api/idea/tasks',
    route((req) => proposeTasks(req.body ?? {}))
  );
  app.post(
    '/api/idea/capacity',
    route((req) => ideaCapacity(req.body ?? {}))
  );
  app.post(
    '/api/idea/assign',
    route((req) => proposeAssignees(req.body ?? {}))
  );
  app.post(
    '/api/idea/create',
    route((req) => createIdeaPlan(req.body ?? {}))
  );
}

// The API of changing real Jira tasks from the screens.
import type { Express } from 'express';
import { route } from '@server/core/http.ts';
import {
  addComment,
  createIssue,
  createOptions,
  details,
  moveIssue,
  updateIssue,
  writable,
} from '@server/connectors/jiraWrite.ts';

/** Adds the routes under /api/jira. */
export function jiraRoutes(app: Express): void {
  app.get(
    '/api/jira/writable',
    route(() => ({ writable: writable() }))
  );
  app.get(
    '/api/jira/projects/:project/options',
    route((req) => createOptions(req.params.project))
  );
  app.post(
    '/api/jira/issues',
    route((req) => createIssue(req.body ?? {}))
  );
  app.get(
    '/api/jira/issues/:key',
    route((req) => details(req.params.key))
  );
  app.put(
    '/api/jira/issues/:key',
    route((req) => updateIssue(req.params.key, req.body ?? {}))
  );
  app.post(
    '/api/jira/issues/:key/transition',
    route((req) => moveIssue(req.params.key, req.body?.id))
  );
  app.post(
    '/api/jira/issues/:key/comments',
    route((req) => addComment(req.params.key, req.body?.text))
  );
}

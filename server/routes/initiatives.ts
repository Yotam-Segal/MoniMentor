// The API of the user's projects ("initiatives" in the code).
import type { Express } from 'express';
import { queryText, route } from '@server/core/http.ts';
import {
  listInitiatives,
  initiativePage,
  createInitiative,
  updateInitiative,
  deleteInitiative,
} from '@server/initiatives/initiatives.ts';

/** Adds the routes under /api/initiatives. */
export function initiativeRoutes(app: Express): void {
  // ?sprint=ID or ?world=ID gives only the projects linked to it.
  app.get(
    '/api/initiatives',
    route((req) =>
      listInitiatives({ sprint: queryText(req, 'sprint'), world: queryText(req, 'world') })
    )
  );
  app.post(
    '/api/initiatives',
    route((req) => createInitiative(req.body ?? {}))
  );
  app.get(
    '/api/initiatives/:id',
    route((req) => initiativePage(req.params.id))
  );
  app.put(
    '/api/initiatives/:id',
    route((req) => updateInitiative(req.params.id, req.body ?? {}))
  );
  app.delete(
    '/api/initiatives/:id',
    route((req) => deleteInitiative(req.params.id))
  );
}

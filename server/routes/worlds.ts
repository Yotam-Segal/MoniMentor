// The API of the content worlds, their files and their links to projects.
import express, { type Express } from 'express';
import { queryText, route, sendError } from '@server/core/http.ts';
import {
  listWorlds,
  worldPage,
  createWorld,
  updateWorld,
  deleteWorld,
  addFile,
  deleteFile,
  fileDownload,
  projectWorlds,
  setProjectWorld,
  MAX_FILE_BYTES,
} from '@server/worlds/worlds.ts';

/** Adds the routes of the content worlds. */
export function worldRoutes(app: Express): void {
  app.get(
    '/api/worlds',
    route(() => listWorlds())
  );
  app.post(
    '/api/worlds',
    route((req) => createWorld(req.body ?? {}))
  );
  app.get(
    '/api/worlds/:id',
    route((req) => worldPage(req.params.id))
  );
  app.put(
    '/api/worlds/:id',
    route((req) => updateWorld(req.params.id, req.body ?? {}))
  );
  app.delete(
    '/api/worlds/:id',
    route((req) => deleteWorld(req.params.id))
  );
  // The file is sent as the raw request body, its name in the query.
  app.post(
    '/api/worlds/:id/files',
    express.raw({ type: 'application/octet-stream', limit: MAX_FILE_BYTES }),
    route((req) => addFile(req.params.id, queryText(req, 'name'), req.body))
  );
  app.delete(
    '/api/worlds/:id/files/:file',
    route((req) => deleteFile(req.params.id, req.params.file))
  );
  // Always downloaded, never shown by the browser: an uploaded page must not run as part of the app.
  app.get('/api/worlds/:id/files/:file', (req, res) => {
    try {
      const file = fileDownload(req.params.id, req.params.file);
      res.set({
        'Content-Type': 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/'/g, '%27')}`,
      });
      res.sendFile(file.path, { dotfiles: 'allow' });
    } catch (error) {
      sendError(res, error);
    }
  });
  app.get(
    '/api/project/:id/worlds',
    route((req) => projectWorlds(req.params.id))
  );
  app.put(
    '/api/project/:id/worlds/:world',
    route((req) => setProjectWorld(req.params.id, req.params.world, Boolean(req.body?.linked)))
  );
}

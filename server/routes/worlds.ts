import express from 'express';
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
  WorldError,
} from '@server/worlds/worlds.ts';

export function worldRoutes(app) {
  // Content worlds and their files.
  const worldAction = (fn) => async (req, res) => {
    try {
      res.json(await fn(req));
    } catch (err) {
      if (!(err instanceof WorldError)) console.error(err);
      res.status(err instanceof WorldError ? 400 : 500).json({ error: err.message });
    }
  };
  app.get(
    '/api/worlds',
    worldAction(() => listWorlds())
  );
  app.post(
    '/api/worlds',
    worldAction((req) => createWorld(req.body ?? {}))
  );
  app.get(
    '/api/worlds/:id',
    worldAction((req) => worldPage(req.params.id))
  );
  app.put(
    '/api/worlds/:id',
    worldAction((req) => updateWorld(req.params.id, req.body ?? {}))
  );
  app.delete(
    '/api/worlds/:id',
    worldAction((req) => deleteWorld(req.params.id))
  );
  // The file is sent as the raw request body, its name in the query.
  app.post(
    '/api/worlds/:id/files',
    express.raw({ type: 'application/octet-stream', limit: MAX_FILE_BYTES }),
    worldAction((req) => addFile(req.params.id, req.query.name, req.body))
  );
  app.delete(
    '/api/worlds/:id/files/:file',
    worldAction((req) => deleteFile(req.params.id, req.params.file))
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
    } catch (err) {
      if (!(err instanceof WorldError)) console.error(err);
      res.status(err instanceof WorldError ? 404 : 500).json({ error: err.message });
    }
  });
  app.get(
    '/api/project/:id/worlds',
    worldAction((req) => projectWorlds(req.params.id))
  );
  app.put(
    '/api/project/:id/worlds/:world',
    worldAction((req) =>
      setProjectWorld(req.params.id, req.params.world, Boolean(req.body?.linked))
    )
  );
}

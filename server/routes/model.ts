// The API of choosing the model in the settings.
import type { Express } from 'express';
import { route } from '@server/core/http.ts';
import { changeModel, modelStatus } from '@server/core/llm.ts';

/** Adds the routes under /api/model. */
export function modelRoutes(app: Express): void {
  app.get('/api/model', route(modelStatus));
  app.put(
    '/api/model',
    route((req) => changeModel(req.body ?? {}))
  );
}

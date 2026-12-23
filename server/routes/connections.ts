// The API of the connections screen: the sources, their sync and the data mode.
import type { Express } from 'express';
import { route } from '@server/core/http.ts';
import {
  activateJira,
  activateOutlook,
  cancelMicrosoftLogin,
  changeMode,
  connect,
  connectionStatus,
  disconnect,
  disconnectAll,
  setPersonEmail,
  startMicrosoftLogin,
  syncAll,
} from '@server/connectors/sync.ts';

/** Adds the routes under /api/connections, and the e-mail of a person. */
export function connectionRoutes(app: Express): void {
  app.get('/api/connections', route(connectionStatus));
  app.post('/api/connections/sync', route(syncAll));
  app.put(
    '/api/connections/mode',
    route((req) => changeMode(req.body?.mode))
  );
  app.put(
    '/api/connections/jira/active',
    route((req) => activateJira(req.body?.kind))
  );
  app.put(
    '/api/connections/outlook/active',
    route((req) => activateOutlook(req.body?.id))
  );
  app.post(
    '/api/connections/microsoft/login',
    route((req) => startMicrosoftLogin(req.body?.clientId))
  );
  app.delete('/api/connections/microsoft/login', route(cancelMicrosoftLogin));
  app.put(
    '/api/person/:id/email',
    route((req) => setPersonEmail(req.params.id, req.body?.email))
  );
  app.put(
    '/api/connections/:id',
    route((req) => connect(req.params.id, req.body?.values))
  );
  app.delete(
    '/api/connections/:id',
    route((req) => disconnect(req.params.id))
  );
  app.delete('/api/connections', route(disconnectAll));
}

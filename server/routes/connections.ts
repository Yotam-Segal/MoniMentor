import { MODE, setMode, team } from '@server/core/data.ts';
import {
  connectionStatus,
  syncAll,
  connect,
  disconnect,
  disconnectAll,
  ConnectionError,
  startMicrosoftLogin,
  cancelMicrosoftLogin,
  setPersonEmail,
} from '@server/connectors/sync.ts';

export function connectionRoutes(app) {
  app.get('/api/connections', (_req, res) => res.json(connectionStatus()));
  app.post('/api/connections/sync', async (_req, res) => {
    try {
      res.json(await syncAll());
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });
  app.put('/api/connections/mode', (req, res) => {
    const mode = req.body?.mode;
    if (!['mock', 'live'].includes(mode)) return res.status(400).json({ error: 'מצב לא תקין' });
    if (mode === 'live' && !connectionStatus().canUseLive)
      return res.status(400).json({ error: 'קודם צריך לסנכרן לפחות מקור אחד' });
    setMode(mode);
    res.json(connectionStatus());
  });
  const orgTreeHas = (id) => team.some((p) => p.id === id);
  const connectionAction = (fn) => async (req, res) => {
    try {
      res.json(await fn(req));
    } catch (err) {
      if (!(err instanceof ConnectionError)) console.error(err);
      res.status(err instanceof ConnectionError ? 400 : 500).json({ error: err.message });
    }
  };
  app.post(
    '/api/connections/microsoft/login',
    connectionAction((req) => startMicrosoftLogin(req.body?.clientId))
  );
  app.delete(
    '/api/connections/microsoft/login',
    connectionAction(() => cancelMicrosoftLogin())
  );
  app.put(
    '/api/person/:id/email',
    connectionAction((req) => {
      if (MODE !== 'live' || !orgTreeHas(req.params.id))
        throw new ConnectionError('אפשר להגדיר מייל רק לעובד בנתונים אמיתיים');
      return setPersonEmail(req.params.id, req.body?.email);
    })
  );
  app.put(
    '/api/connections/:id',
    connectionAction((req) => connect(req.params.id, req.body?.values))
  );
  app.delete(
    '/api/connections/:id',
    connectionAction((req) => disconnect(req.params.id))
  );
  app.delete(
    '/api/connections',
    connectionAction(() => disconnectAll())
  );
}

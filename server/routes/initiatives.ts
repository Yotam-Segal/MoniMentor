import {
  listInitiatives,
  initiativePage,
  createInitiative,
  updateInitiative,
  deleteInitiative,
  InitiativeError,
} from '@server/initiatives/initiatives.ts';

export function initiativeRoutes(app) {
  const action = (fn) => (req, res) => {
    try {
      res.json(fn(req));
    } catch (err) {
      if (!(err instanceof InitiativeError)) console.error(err);
      res.status(err instanceof InitiativeError ? 400 : 500).json({ error: err.message });
    }
  };
  // ?sprint=ID or ?world=ID gives only the projects linked to it.
  app.get(
    '/api/initiatives',
    action((req) => listInitiatives({ sprint: req.query.sprint, world: req.query.world }))
  );
  app.post(
    '/api/initiatives',
    action((req) => createInitiative(req.body ?? {}))
  );
  app.get(
    '/api/initiatives/:id',
    action((req) => initiativePage(req.params.id))
  );
  app.put(
    '/api/initiatives/:id',
    action((req) => updateInitiative(req.params.id, req.body ?? {}))
  );
  app.delete(
    '/api/initiatives/:id',
    action((req) => deleteInitiative(req.params.id))
  );
}

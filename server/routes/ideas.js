import { ideaOptions, proposeProject, proposeTasks, ideaCapacity, proposeAssignees, createIdeaPlan, IdeaError } from '../agents/ideaAgent.js';
import { WorkError } from '../projects/work.js';
import { WorldError } from '../worlds/worlds.js';
import { InitiativeError } from '../initiatives/initiatives.js';

const EXPECTED = [IdeaError, WorkError, WorldError, InitiativeError];

export function ideaRoutes(app) {
  const action = (fn) => async (req, res) => {
    try {
      res.json(await fn(req.body ?? {}));
    } catch (err) {
      const expected = EXPECTED.some((E) => err instanceof E);
      if (!expected) console.error(err);
      res.status(expected ? 400 : 500).json({ error: err.message });
    }
  };
  app.get('/api/idea/options', action(() => ideaOptions()));
  app.post('/api/idea/project', action(proposeProject));
  app.post('/api/idea/tasks', action(proposeTasks));
  app.post('/api/idea/capacity', action(ideaCapacity));
  app.post('/api/idea/assign', action(proposeAssignees));
  app.post('/api/idea/create', action(createIdeaPlan));
}

import 'dotenv/config';
import express from 'express';
import { MODE, REPORT_DATE, reload } from './core/data.js';
import { today } from './connectors/util.js';
import { jiraRoutes } from './connectors/jiraWrite.js';
import { scheduleRoutes, startScheduler } from './agents/scheduler.js';
import { connectionRoutes } from './routes/connections.js';
import { agentRoutes } from './routes/agents.js';
import { orgRoutes } from './routes/org.js';
import { projectRoutes } from './routes/projects.js';
import { worldRoutes } from './routes/worlds.js';
import { reportRoutes } from './routes/reports.js';
import { initiativeRoutes } from './routes/initiatives.js';

const app = express();
// The server can change things in Jira, so it answers only to local host names (blocks DNS rebinding).
app.use((req, res, next) => (['localhost', '127.0.0.1'].includes(req.hostname) ? next() : res.status(403).json({ error: 'forbidden' })));
app.use(express.json({ limit: '1mb' }));
// Live data follows the wall clock, also when the server runs past midnight.
app.use((_req, _res, next) => {
  if (MODE === 'live' && REPORT_DATE !== today()) reload();
  next();
});

connectionRoutes(app);
jiraRoutes(app);
scheduleRoutes(app);
agentRoutes(app);
orgRoutes(app);
projectRoutes(app);
worldRoutes(app);
reportRoutes(app);
initiativeRoutes(app);

const port =process.env.PORT || 3001;
// Local machine only: there is no authentication, and live mode holds real data.
app.listen(port, '127.0.0.1', () => {
  console.log(`MoniMentor server on http://localhost:${port}`);
  startScheduler();
});

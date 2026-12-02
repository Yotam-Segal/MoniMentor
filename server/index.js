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
import { ideaRoutes } from './routes/ideas.js';

const app = express();
// The server can change things in Jira, so it answers only to local host names (blocks DNS rebinding).
app.use((req, res, next) => (['localhost', '127.0.0.1'].includes(req.hostname) ? next() : res.status(403).json({ error: 'forbidden' })));
// Another website open in the browser must not be able to start actions here (some cost money or sync real data).
app.use((req, res, next) => {
  const { origin } = req.headers;
  if (['GET', 'HEAD'].includes(req.method) || !origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return next();
  res.status(403).json({ error: 'forbidden' });
});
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
ideaRoutes(app);

// Whatever a route did not handle itself still answers in JSON, which the screens know how to show.
app.use('/api', (_req, res) => res.status(404).json({ error: 'הכתובת לא נמצאה בשרת. ייתכן שצריך להפעיל אותו מחדש.' }));
app.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.type === 'entity.too.large' ? 'התוכן גדול מדי' : 'אירעה שגיאה בשרת' });
});

const port =process.env.PORT || 3001;
// Local machine only: there is no authentication, and live mode holds real data.
app.listen(port, '127.0.0.1', () => {
  console.log(`MoniMentor server on http://localhost:${port}`);
  startScheduler();
});

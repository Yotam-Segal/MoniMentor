import 'dotenv/config';
import express from 'express';
import { installSystemTrust } from './core/trust.ts';
import { MODE, REPORT_DATE, reload } from './core/data.ts';

// Trust the machine's certificate store, so internal/self-signed servers work in a closed network.
installSystemTrust();
import { today } from './connectors/util.ts';
import { logUnexpected } from './core/errors.ts';
import { startScheduler } from './agents/scheduler.ts';
import { jiraRoutes } from './routes/jira.ts';
import { scheduleRoutes } from './routes/schedules.ts';
import { connectionRoutes } from './routes/connections.ts';
import { agentRoutes } from './routes/agents.ts';
import { orgRoutes } from './routes/org.ts';
import { projectRoutes } from './routes/projects.ts';
import { worldRoutes } from './routes/worlds.ts';
import { reportRoutes } from './routes/reports.ts';
import { initiativeRoutes } from './routes/initiatives.ts';
import { meetingPrepRoutes } from './routes/meetingPrep.ts';
import { ideaRoutes } from './routes/ideas.ts';

const app = express();
// The server can change things in Jira, so it answers only to local host names (blocks DNS rebinding).
app.use((req, res, next) =>
  ['localhost', '127.0.0.1'].includes(req.hostname)
    ? next()
    : res.status(403).json({ error: 'forbidden' })
);
// Another website open in the browser must not be able to start actions here (some cost money or sync real data).
app.use((req, res, next) => {
  const { origin } = req.headers;
  if (
    ['GET', 'HEAD'].includes(req.method) ||
    !origin ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  )
    return next();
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
meetingPrepRoutes(app);
initiativeRoutes(app);
ideaRoutes(app);

// Whatever a route did not handle itself still answers in JSON, which the screens know how to show.
app.use('/api', (_req, res) =>
  res.status(404).json({ error: 'הכתובת לא נמצאה בשרת. ייתכן שצריך להפעיל אותו מחדש.' })
);
app.use((err, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  const status = err.status ?? 500;
  if (status >= 500) logUnexpected(err);
  res
    .status(status)
    .json({ error: err.type === 'entity.too.large' ? 'התוכן גדול מדי' : 'אירעה שגיאה בשרת' });
});

// Its own variable, not PORT: tools such as dev previews set PORT for the web server, and the two must not collide.
const port = Number(process.env.API_PORT) || 3001;
// Local machine only: there is no authentication, and live mode holds real data.
app.listen(port, '127.0.0.1', () => {
  console.log(`MoniMentor server on http://localhost:${port}`);
  startScheduler();
});

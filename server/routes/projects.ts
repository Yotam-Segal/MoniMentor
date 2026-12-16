import type { Express, Request, Response } from 'express';
import { llmReady } from '@server/core/llm.ts';
import { taskDetail } from '@server/projects/tasks.ts';
import { search } from '@server/core/search.ts';
import {
  dashboard,
  showWidget,
  removeWidget,
  HOME,
  WidgetError,
} from '@server/projects/widgets.ts';
import { createCharts } from '@server/agents/chartAgent.ts';
import { suggestAssignees } from '@server/agents/assigneeAgent.ts';
import {
  workOptions,
  createProject,
  createTask,
  taskForm,
  updateTask,
  deleteTask,
  WorkError,
} from '@server/projects/work.ts';
import { meId } from '@server/people/org.ts';
import { projectsForTeam, projectDetail } from '@server/projects/projects.ts';

export function projectRoutes(app: Express) {
  const workAction = (fn: (req: Request) => unknown) => (req: Request, res: Response) => {
    try {
      res.json(fn(req));
    } catch (err) {
      if (!(err instanceof WorkError)) console.error(err);
      res.status(err instanceof WorkError ? 400 : 500).json({ error: err.message });
    }
  };
  app.post('/api/mock/suggest-assignee', async (req, res) => {
    try {
      if (!llmReady()) throw new WorkError('ANTHROPIC_API_KEY חסר בקובץ .env');
      res.json(await suggestAssignees(req.body ?? {}));
    } catch (err) {
      if (!(err instanceof WorkError)) console.error(err);
      res.status(err instanceof WorkError ? 400 : 500).json({ error: err.message });
    }
  });
  app.get('/api/mock/options', (_req, res) => res.json(workOptions()));
  app.post(
    '/api/mock/projects',
    workAction((req) => createProject(req.body ?? {}))
  );
  app.post(
    '/api/mock/tasks',
    workAction((req) => createTask(req.body ?? {}))
  );
  app.get(
    '/api/mock/tasks/:key',
    workAction((req) => taskForm(req.params.key))
  );
  app.put(
    '/api/mock/tasks/:key',
    workAction((req) => updateTask(req.params.key, req.body ?? {}))
  );
  app.delete(
    '/api/mock/tasks/:key',
    workAction((req) => deleteTask(req.params.key))
  );

  app.get('/api/projects', (req, res) =>
    res.json(projectsForTeam(String(req.query.team || meId())))
  );
  // The graphs of a project screen and of the home screen. Every successful change answers with the new screen.
  function widgetRoutes(base: string, scopeOf: (req: Request) => string) {
    const action =
      (fn: (scope: string, req: Request) => unknown) => async (req: Request, res: Response) => {
        try {
          await fn(scopeOf(req), req);
          res.json({ ...dashboard(scopeOf(req)), canCreate: llmReady() });
        } catch (err) {
          if (!(err instanceof WidgetError)) console.error(err);
          res.status(err instanceof WidgetError ? 400 : 500).json({ error: err.message });
        }
      };
    app.get(
      base,
      action(() => {})
    );
    // Building a graph takes a while, so it answers with one JSON line per step and then the new screen (or an error).
    app.post(base, async (req, res) => {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      const send = (line) => res.write(`${JSON.stringify(line)}\n`);
      try {
        if (!llmReady()) throw new WidgetError('ANTHROPIC_API_KEY חסר בקובץ .env');
        await createCharts(scopeOf(req), req.body?.request, (step) => send({ step }));
        send({ board: { ...dashboard(scopeOf(req)), canCreate: true } });
      } catch (err) {
        if (!(err instanceof WidgetError)) console.error(err);
        send({ error: err.message });
      }
      res.end();
    });
    app.put(
      `${base}/:widget`,
      action((scope, req) => showWidget(scope, req.params.widget, Boolean(req.body?.visible)))
    );
    app.delete(
      `${base}/:widget`,
      action((scope, req) => removeWidget(scope, req.params.widget))
    );
  }
  widgetRoutes('/api/project/:id/widgets', (req) => req.params.id);
  widgetRoutes('/api/home/widgets', () => HOME);

  app.get('/api/project/:id', (req, res) => {
    const detail = projectDetail(req.params.id);
    if (!detail) return res.status(404).json({ error: 'ספרינט לא נמצא' });
    res.json(detail);
  });

  app.get('/api/search', (req, res) =>
    res.json(search(String(req.query.q ?? '').slice(0, 100), req.query.type))
  );
  app.get('/api/task/:key', (req, res) => {
    const task = taskDetail(req.params.key);
    if (!task) return res.status(404).json({ error: 'משימה לא נמצאה' });
    res.json(task);
  });
}

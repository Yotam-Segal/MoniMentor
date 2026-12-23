// The API of the projects, their tasks and graphs, and the search.
import type { Express, Request } from 'express';
import { logUnexpected, messageOf, need } from '@server/core/errors.ts';
import { queryText, route } from '@server/core/http.ts';
import { llmReady, requireLlm } from '@server/core/llm.ts';
import { taskDetail } from '@server/projects/tasks.ts';
import { search } from '@server/core/search.ts';
import {
  dashboard,
  showWidget,
  removeWidget,
  HOME,
  initiativeScope,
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
} from '@server/projects/work.ts';
import { meId } from '@server/people/org.ts';
import { projectsForTeam, projectDetail } from '@server/projects/projects.ts';

/** Adds the routes of the projects, tasks, graphs and search. */
export function projectRoutes(app: Express): void {
  app.post(
    '/api/mock/suggest-assignee',
    route((req) => suggestAssignees(req.body ?? {}))
  );
  app.get('/api/mock/options', route(workOptions));
  app.post(
    '/api/mock/projects',
    route((req) => createProject(req.body ?? {}))
  );
  app.post(
    '/api/mock/tasks',
    route((req) => createTask(req.body ?? {}))
  );
  app.get(
    '/api/mock/tasks/:key',
    route((req) => taskForm(req.params.key))
  );
  app.put(
    '/api/mock/tasks/:key',
    route((req) => updateTask(req.params.key, req.body ?? {}))
  );
  app.delete(
    '/api/mock/tasks/:key',
    route((req) => deleteTask(req.params.key))
  );

  app.get(
    '/api/projects',
    route((req) => projectsForTeam(queryText(req, 'team') || meId()))
  );
  // The graphs of a sprint screen, a project screen and of the home screen. Every successful change answers with the new screen.
  function widgetRoutes(base: string, scopeOf: (req: Request) => string) {
    const board = (scope: string) => ({ ...dashboard(scope), canCreate: llmReady() });
    const action = (change: (scope: string, req: Request) => void) =>
      route((req) => {
        change(scopeOf(req), req);
        return board(scopeOf(req));
      });
    app.get(
      base,
      route((req) => board(scopeOf(req)))
    );
    // Building a graph takes a while, so it answers with one JSON line per step and then the new screen (or an error).
    app.post(base, async (req, res) => {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      const send = (line) => res.write(`${JSON.stringify(line)}\n`);
      try {
        requireLlm();
        await createCharts(scopeOf(req), req.body?.request, (step) => send({ step }));
        send({ board: board(scopeOf(req)) });
      } catch (err) {
        logUnexpected(err);
        send({ error: messageOf(err) });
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
  widgetRoutes('/api/initiatives/:id/widgets', (req) => initiativeScope(req.params.id));

  app.get(
    '/api/project/:id',
    route((req) => {
      const detail = projectDetail(req.params.id);
      need(detail, 'ספרינט לא נמצא', 404);
      return detail;
    })
  );

  app.get(
    '/api/search',
    route((req) => search((queryText(req, 'q') ?? '').slice(0, 100), queryText(req, 'type')))
  );
  app.get(
    '/api/task/:key',
    route((req) => {
      const task = taskDetail(req.params.key);
      need(task, 'משימה לא נמצאה', 404);
      return task;
    })
  );
}

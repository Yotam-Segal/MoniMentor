// Turns a server function into an Express handler: its result is the JSON answer, an AppError its status.
import type { Request, RequestHandler, Response } from 'express';
import { AppError, logUnexpected, messageOf } from './errors.ts';

/** Wraps a function for a route. One that returns nothing still answers with JSON. */
export const route =
  (handler: (req: Request) => unknown): RequestHandler =>
  async (req, res) => {
    try {
      res.json((await handler(req)) ?? { ok: true });
    } catch (error) {
      sendError(res, error);
    }
  };

/** Answers with the error's message, or a general one for anything unexpected (which is logged). */
export function sendError(res: Response, error: unknown): void {
  logUnexpected(error);
  res
    .status(error instanceof AppError ? error.status : 500)
    .type('json')
    .json({ error: messageOf(error) });
}

/** A text value from the query string, or undefined when it is missing or repeated. */
export function queryText(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === 'string' ? value : undefined;
}

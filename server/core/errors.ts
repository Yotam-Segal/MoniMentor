// The errors the screens are meant to see, and the check that raises them.

/** An error the user should see, with the HTTP status that goes with it. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    options?: ErrorOptions
  ) {
    super(message, options);
  }
}

/** Another service (Jira, GitHub, Microsoft) answered with an error. A 4xx is about the request, the rest is on them. */
export class UpstreamError extends AppError {
  constructor(
    message: string,
    /** The status the other service answered with. */
    readonly upstreamStatus: number
  ) {
    super(message, upstreamStatus < 500 ? 400 : 502);
  }
}

/** Raises an AppError with this message unless the condition holds. */
export function need(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new AppError(message, status);
}

/** What to tell the user about any error: the message of an AppError, or a general one. */
export const messageOf = (error: unknown): string =>
  error instanceof AppError ? error.message : 'אירעה שגיאה בשרת';

/** Logs an error that is not simply about the request. */
export function logUnexpected(error: unknown, label = '[server]'): void {
  if (!(error instanceof AppError) || error.status >= 500) console.error(label, error);
}

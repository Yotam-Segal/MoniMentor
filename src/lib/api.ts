const NO_SERVER = 'אין תשובה מהשרת. ודאו שהוא רץ (npm run dev) ורעננו את הדף.';

import type { ApiError } from '@shared/types.ts';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

// `T` is the shape the endpoint answers with, e.g. `api<ProjectSummary[]>('GET', '/api/projects')`.
// Left out, it is `any`, as before.
export async function api<T = unknown>(
  method: HttpMethod,
  url: string,
  body?: unknown
): Promise<T> {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(NO_SERVER);
  }
  // A server that is down or crashed answers with an empty or HTML page, not JSON.
  const data: T | ApiError | undefined = await res.json().catch(() => undefined);
  if (!res.ok)
    throw new Error(
      (data as ApiError | undefined)?.error ||
        (res.status >= 500 ? NO_SERVER : `שגיאה ${res.status}`)
    );
  if (data === undefined) throw new Error(NO_SERVER);
  return data as T;
}

// "Continue without connecting" lasts for this visit only: the next entry shows the setup again.
const SKIP = 'mm.skipSetup';
export const skippedSetup = () => {
  try {
    return sessionStorage.getItem(SKIP) === '1';
  } catch {
    return false;
  }
};
export const setSkippedSetup = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(SKIP, '1');
    else sessionStorage.removeItem(SKIP);
  } catch {
    /* not persisted */
  }
};

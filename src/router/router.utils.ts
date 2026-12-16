// Finding the screen of an address, e.g. `/project/mvp` → the sprint page with `{ id: 'mvp' }`.
import { FALLBACK_ROUTE, ROUTES, type RouteDef } from './routes.tsx';

export type RouteMatch = { route: RouteDef; params: Record<string, string> };

/** The `:name` values of `path` in `address`, or null when it does not fit. */
function matchPath(path: string, address: string): Record<string, string> | null {
  const pattern = path.split('/');
  const parts = address.split('/');
  if (pattern.length !== parts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i].startsWith(':')) params[pattern[i].slice(1)] = parts[i];
    else if (pattern[i] !== parts[i]) return null;
  }
  return params;
}

/** The first route that fits the address; the desk when none does. */
export function matchRoute(address: string): RouteMatch {
  for (const route of ROUTES) {
    const params = matchPath(route.path, address);
    if (params) return { route, params };
  }
  return { route: FALLBACK_ROUTE, params: {} };
}

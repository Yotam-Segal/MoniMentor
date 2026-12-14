import { useHash } from '@/lib/hooks.ts';
import { matchRoute, type RouteMatch } from './router.utils.ts';

/** The current address and the screen it shows. */
export function useRoute(): RouteMatch & { address: string } {
  const address = useHash();
  return { address, ...matchRoute(address) };
}

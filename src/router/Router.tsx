import ErrorBoundary from '@/components/ui/ErrorBoundary.tsx';
import type { RouteMatch } from './router.utils.ts';

type RouterProps = {
  /** The current address, e.g. `/project/mvp`; a new address starts the page afresh. */
  address: string;
  match: RouteMatch;
  onDisconnected: () => void;
};

// Shows the page of the current address. A bug in it stays inside it (ErrorBoundary).
export default function Router({ address, match, onDisconnected }: RouterProps) {
  return (
    <ErrorBoundary key={address}>
      {match.route.render({ params: match.params, onDisconnected })}
    </ErrorBoundary>
  );
}

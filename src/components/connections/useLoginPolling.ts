import { useInterval } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import type { ConnectionStatus } from '@shared/types.ts';

const POLL_MS = 3000;

// While a Microsoft sign-in waits for the user, re-read the status until it completes or fails.
export default function useLoginPolling(
  status: ConnectionStatus | null,
  onStatus: (status: ConnectionStatus) => void
) {
  const waiting = Boolean(status?.microsoftLogin && !status.microsoftLogin.error);
  useInterval(
    () => {
      api<ConnectionStatus>('GET', '/api/connections')
        .then(onStatus)
        .catch(() => {});
    },
    waiting ? POLL_MS : null
  );
}

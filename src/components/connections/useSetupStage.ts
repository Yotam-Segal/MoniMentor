import { useState } from 'react';
import { skippedSetup, setSkippedSetup } from '@/lib/api.ts';
import { useApi } from '@/lib/hooks.ts';

export type SetupStage = 'checking' | 'setup' | 'app';

/**
 * Whether to show the setup screen or the app: 'checking' → 'setup' (nothing connected on entry, or just
 * disconnected) → 'app'. Until the user moves on, the stage follows from the connection status.
 */
export function useSetupStage(): { stage: SetupStage; finish: () => void; restart: () => void } {
  const connections = useApi<{ anyConnected: boolean }>('/api/connections');
  const [chosen, setChosen] = useState<'setup' | 'app' | null>(null);
  const stage: SetupStage =
    chosen ??
    (connections.error
      ? 'app' // server down: the pages show their own errors
      : !connections.data
        ? 'checking'
        : connections.data.anyConnected || skippedSetup()
          ? 'app'
          : 'setup');

  function finish() {
    setSkippedSetup(true);
    window.location.hash = '#/';
    setChosen('app');
  }
  function restart() {
    setSkippedSetup(false);
    setChosen('setup');
  }

  return { stage, finish, restart };
}

import { useEffect } from 'react';
import { api } from '../../lib/api.js';

// While a Microsoft sign-in waits for the user, re-read the status until it completes or fails.
export default function useLoginPolling(status, onStatus) {
  const waiting = Boolean(status?.microsoftLogin && !status.microsoftLogin.error);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      api('GET', '/api/connections').then(onStatus).catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [waiting, onStatus]);
}

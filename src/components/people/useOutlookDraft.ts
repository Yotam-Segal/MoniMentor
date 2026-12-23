import { useApi } from '@/lib/hooks.ts';
import type { ConnectionStatus, OutlookDrafts } from '@shared/types.ts';

/** Builds links that open a draft in Outlook on the web: nothing is saved or sent until the user does it there. */
export function useOutlookDraft(): (
  kind: keyof OutlookDrafts,
  fields: Record<string, string>
) => string | undefined {
  const { data } = useApi<ConnectionStatus>('/api/connections');
  // encodeURIComponent, not URLSearchParams: Outlook shows "+" literally.
  return (kind, fields) =>
    data
      ? data.outlookDrafts[kind] +
        Object.entries(fields)
          .filter(([, value]) => value)
          .map(([name, value]) => `&${name}=${encodeURIComponent(value)}`)
          .join('')
      : undefined;
}

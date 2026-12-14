import { useApi } from '@/lib/hooks.ts';

/** Whether Jira is connected with the right to change it; the forms are hidden otherwise. */
export const useWritable = (): boolean =>
  useApi<{ writable: boolean }>('/api/jira/writable').data?.writable ?? false;

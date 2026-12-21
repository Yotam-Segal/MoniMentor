// The documents the schedules prepared: one copy for the menu's mark, the desk and the schedules screen.
import { createContext, useContext, type ReactNode } from 'react';
import { api } from '@/lib/api.ts';
import { useApi, useInterval } from '@/lib/hooks.ts';
import type { ReadyData } from '@shared/types.ts';

// How often to look for documents that were written meanwhile.
const REFRESH_MS = 60_000;

type Ready = {
  /** Null until the first answer. */
  ready: ReadyData | null;
  error: string;
  /** The user opened the document a schedule made at `at`. */
  markRead: (scheduleId: string, at: string) => Promise<void>;
};

const ReadyContext = createContext<Ready | null>(null);
/** The prepared documents, and marking one as read. */
export const useReady = (): Ready => useContext(ReadyContext);

export default function ReadyProvider({ children }: { children: ReactNode }) {
  const { data, error, setData, reload } = useApi<ReadyData>('/api/schedules/ready');
  useInterval(reload, REFRESH_MS);

  const markRead = async (scheduleId: string, at: string) =>
    setData(await api<ReadyData>('PUT', `/api/schedules/${scheduleId}/read`, { at }));

  return (
    <ReadyContext.Provider value={{ ready: data, error, markRead }}>
      {children}
    </ReadyContext.Provider>
  );
}

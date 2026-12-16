import type { HttpMethod } from '@/lib/api.ts';

// What the card says once a proposal was handled.
export const STATE_LABEL = { done: '✅ בוצע', rejected: 'בוטל', opened: 'נפתח ב-Outlook' };

/**
 * An action the agent proposes. Either a `link` (a draft that opens in Outlook) or a `request` that changes
 * something, which is sent only when the user clicks.
 */
export type Proposal = {
  id: string;
  title: string;
  /** Label and value pairs describing the action. */
  rows: [string, string][];
  link?: string;
  request?: { method: HttpMethod; url: string; body?: unknown };
  approveLabel?: string;
  /** Unset while waiting for the user. */
  state?: 'working' | 'done' | 'rejected' | 'opened';
  /** What the change created, e.g. a task key. */
  key?: string | null;
  /** Why it failed, or a warning that came with it. */
  failed?: string | null;
};

export type AgentMessage = {
  role: 'user' | 'assistant';
  content: string;
  proposals?: Proposal[];
  error?: boolean;
};

import { MAX_CHATS, type Chat, type ChatMessage, type Feedback } from './chat.store.ts';

// Keeps the newest MAX_CHATS, but never drops a pinned chat.
export const trim = (chats: Chat[]): Chat[] => chats.filter((c, i) => c.pinned || i < MAX_CHATS);

export const load = <T>(key: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

export const save = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable or full – history just won't persist */
  }
};

export const titleOf = (messages: ChatMessage[]): string =>
  (messages.find((m) => m.role === 'user')?.content ?? 'שיחה חדשה').slice(0, 45);

/** Error bubbles (⚠️) are display-only: never rated, never sent back to the model. */
export const isError = (m: ChatMessage): boolean => m.content.startsWith('⚠️');
/** The text of a message without the error mark, for showing it. */
export const withoutMark = (content: string): string => content.replace(/^⚠️\s*/, '');

/** Asks the chat endpoint, and hands each piece of the answer to `onChunk` as it arrives. */
export async function streamChat(
  messages: ChatMessage[],
  signal: AbortSignal,
  onChunk: (chunk: string) => void
): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messages.filter((m) => !isError(m)) }),
    signal,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `שגיאה ${res.status}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onChunk(decoder.decode(value, { stream: true }));
  }
}

/** Saves a rating on the server (for insights). Throws when it was not saved. */
export async function sendFeedback(body: {
  id: string;
  rating: Feedback['rating'] | null;
  reason: string | null;
  question: string;
  answer: string;
}): Promise<void> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error();
}

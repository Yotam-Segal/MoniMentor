import type { Chat } from '@/chat/chat.store.ts';

export const norm = (s: string): string => String(s).toLowerCase();

/** What the user wrote in the chat: the filter looks at that (and the chat's name), not at the answers. */
export const sentIn = (c: Chat): string[] =>
  c.messages.filter((m) => m.role === 'user').map((m) => m.content);

export const matches = (c: Chat, words: string[]): boolean => {
  const text = norm([c.name ?? '', ...sentIn(c)].join('\n'));
  return words.every((w) => text.includes(w));
};

/** The first message that has a searched word, and the part of it around that word. */
export function hitOf(c: Chat, words: string[]): string | null {
  if (!words.length) return null;
  const hit = sentIn(c).find((t) => words.some((w) => norm(t).includes(w)));
  if (!hit) return null;
  const word = words.find((w) => norm(hit).includes(w));
  const at = Math.max(0, norm(hit).indexOf(word) - 30);
  return `${at ? '…' : ''}${hit.slice(at, at + 110)}${hit.length > at + 110 ? '…' : ''}`;
}

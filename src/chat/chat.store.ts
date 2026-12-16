// The chat's history, kept in this browser's localStorage (per user and browser, not on the server).
export const CHATS_KEY = 'mm.chats';
export const ACTIVE_KEY = 'mm.activeChat';
export const MAX_CHATS = 50;
export const MAX_PINNED = 3;

/** Added to an answer the user stopped. */
export const STOPPED = '(התשובה נעצרה)';

/** A rating of an answer; a dislike may say why. */
export type Feedback = { rating: 'up' | 'down'; reason: string | null };

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
  feedback?: Feedback;
};

/** A conversation in the history. `name` is the one the user gave it; `title` is its first question. */
export type Chat = {
  id: string;
  title: string;
  name?: string;
  pinned?: boolean;
  updatedAt: number;
  messages: ChatMessage[];
  /** The name of the chat it was branched from. */
  branchedFrom?: string;
};

// Chat state shared by the agent page and the floating popup: one conversation, one history.
// It lives above the router, so an answer keeps streaming while the user moves between pages.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ACTIVE_KEY,
  CHATS_KEY,
  MAX_PINNED,
  STOPPED,
  type Chat,
  type ChatMessage,
  type Feedback,
} from './chat.store.ts';
import { load, save, sendFeedback, streamChat, titleOf, trim } from './chat.utils.ts';

const ChatContext = createContext<ReturnType<typeof useChatState> | null>(null);
export const useChat = () => useContext(ChatContext);

export default function ChatProvider({ children }: { children: ReactNode }) {
  return <ChatContext.Provider value={useChatState()}>{children}</ChatContext.Provider>;
}

function useChatState() {
  const [chats, setChats] = useState<Chat[]>(() => load(CHATS_KEY, []));
  const [activeId, setActiveId] = useState<string | null>(() => {
    const id = load(ACTIVE_KEY, null);
    return load<Chat[]>(CHATS_KEY, []).some((c) => c.id === id) ? id : null;
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const id = load(ACTIVE_KEY, null);
    return load<Chat[]>(CHATS_KEY, []).find((c) => c.id === id)?.messages ?? [];
  });
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState(false); // an answer is arriving and can be stopped
  const [answeredId, setAnsweredId] = useState<string | null>(null); // the chat whose answer just arrived in full
  const abort = useRef<AbortController | null>(null);
  const stop = () => abort.current?.abort();

  // Saves a conversation into the history list (skipping a still-empty assistant reply). Called wherever the
  // messages change for real: a question sent, an answer finished, a rating.
  function record(id: string, list: ChatMessage[]) {
    const clean = list.filter((m) => m.content || m.role === 'user');
    if (!clean.length) return;
    setChats((all) => {
      const old = all.find((c) => c.id === id);
      const sameText =
        old &&
        old.messages.length === clean.length &&
        old.messages.every((m, i) => m.content === clean[i].content);
      // Rating an answer must not reorder the history.
      if (sameText) return all.map((c) => (c === old ? { ...c, messages: clean } : c));
      const rest = all.filter((c) => c.id !== id);
      return trim([
        { ...old, id, title: titleOf(clean), updatedAt: Date.now(), messages: clean },
        ...rest,
      ]);
    });
  }

  // The history is mirrored to localStorage, an outside system, so this is what effects are for.
  useEffect(() => save(CHATS_KEY, chats), [chats]);
  useEffect(() => save(ACTIVE_KEY, activeId), [activeId]);

  function newChat() {
    if (busy) return;
    setActiveId(null);
    setMessages([]);
  }

  // Coming back to the agents screen shows the start of a new conversation (the previous one stays in the history),
  // except when the way there asked for a particular chat. A running answer is left on screen.
  const keepChat = useRef(false);
  const keepOnArrival = () => {
    keepChat.current = true;
  };
  // A subscription to the browser's navigation, made once; it always calls the latest newChat.
  const startNew = useRef(newChat);
  startNew.current = newChat;
  useEffect(() => {
    const arrive = () => {
      if (window.location.hash !== '#/agent') return;
      if (!keepChat.current) startNew.current();
      keepChat.current = false;
    };
    window.addEventListener('hashchange', arrive);
    return () => window.removeEventListener('hashchange', arrive);
  }, []);

  function openChat(id: string) {
    if (busy || id === activeId) return;
    setAnsweredId(null);
    setActiveId(id);
    setMessages(chats.find((c) => c.id === id)?.messages ?? []);
  }

  function togglePin(id: string) {
    setChats((all) => {
      const full = all.filter((c) => c.pinned).length >= MAX_PINNED;
      return all.map((c) =>
        c.id !== id ? c : c.pinned ? { ...c, pinned: false } : full ? c : { ...c, pinned: true }
      );
    });
  }

  function deleteChats(ids: string[]) {
    if (busy) return;
    setChats((all) => all.filter((c) => !ids.includes(c.id)));
    if (ids.includes(activeId)) {
      setActiveId(null);
      setMessages([]);
    }
  }
  const deleteChat = (id: string) => deleteChats([id]);

  // A name the user chose is kept apart from `title`, which follows the first message. Empty = back to that.
  function renameChat(id: string, name: string) {
    const clean = name.trim().slice(0, 80);
    setChats((all) =>
      all.map((c) =>
        c.id === id ? { ...c, name: clean && clean !== c.title ? clean : undefined } : c
      )
    );
  }

  // A new conversation that starts as a copy of another one, up to and including the chosen answer.
  function branchFrom(chatId: string, index: number) {
    if (busy) return;
    const source = chats.find((c) => c.id === chatId);
    const from = chatId === activeId ? messages : source?.messages;
    if (!from?.[index]) return;
    // Ratings belong to the original answers.
    const copy = from.slice(0, index + 1).map(({ role, content }) => ({ role, content }));
    const id = Date.now().toString(36);
    const branchedFrom = source?.name ?? source?.title ?? titleOf(from);
    setChats((all) =>
      trim([
        { id, title: titleOf(copy), branchedFrom, updatedAt: Date.now(), messages: copy },
        ...all,
      ])
    );
    setActiveId(id);
    setMessages(copy);
  }

  // Rating is kept on the message (for the UI) and sent to the server (for insights).
  async function rate(index: number, feedback: Feedback | null) {
    const previous = messages[index].feedback ?? null;
    const apply = (value: Feedback | null) => {
      const next = messages.map((x, i) =>
        i === index ? { ...x, feedback: value ?? undefined } : x
      );
      setMessages(next);
      record(activeId, next);
    };
    apply(feedback);
    try {
      await sendFeedback({
        id: `${activeId}:${index}`,
        rating: feedback?.rating ?? null,
        reason: feedback?.reason ?? null,
        question: messages[index - 1]?.content ?? '',
        answer: messages[index].content,
      });
    } catch {
      apply(previous); // not saved – don't pretend it was
    }
  }

  // Returns false when nothing was sent, so the composer can keep the typed text.
  function send(text: string) {
    const content = text.trim();
    if (!content || busy) return false;
    const id = activeId ?? Date.now().toString(36);
    setActiveId(id);
    stream(id, [...messages, { role: 'user', content }]);
    return true;
  }

  async function stream(id: string, next: ChatMessage[]) {
    setMessages([...next, { role: 'assistant', content: '' }]);
    record(id, next);
    setBusy(true);
    setStreaming(true);
    setAnsweredId(null);
    abort.current = new AbortController();
    const { signal } = abort.current;

    // The answer so far, kept here too so it can be saved to the history when it ends.
    let answer = '';
    const patch = (fn: (content: string) => string) => {
      answer = fn(answer);
      const content = answer;
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = { ...copy[copy.length - 1], content };
        return copy;
      });
    };

    try {
      await streamChat(next, signal, (chunk) => patch((c) => c + chunk));
      setAnsweredId(id);
    } catch (e) {
      // Stopped by the user: what already arrived stays.
      if (signal.aborted) patch((c) => (c ? `${c}\n\n${STOPPED}` : STOPPED));
      else patch(() => `⚠️ ${e.message}`);
    } finally {
      setBusy(false);
      setStreaming(false);
      record(id, [...next, { role: 'assistant', content: answer }]);
    }
  }

  return {
    chats,
    activeId,
    messages,
    busy,
    streaming,
    answeredId,
    stop,
    send,
    rate,
    newChat,
    openChat,
    keepOnArrival,
    togglePin,
    deleteChat,
    deleteChats,
    renameChat,
    branchFrom,
  };
}

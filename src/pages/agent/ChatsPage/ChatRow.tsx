import { useState, type FormEvent } from 'react';
import { useChat } from '@/chat/ChatProvider.tsx';
import { MAX_PINNED, type Chat } from '@/chat/chat.store.ts';
import { isError, withoutMark } from '@/chat/chat.utils.ts';
import Markdown from '@/components/ui/Markdown.tsx';
import { compactDateTime } from '@/lib/format.ts';
import { hitOf } from './ChatsPage.utils.ts';

type ChatRowProps = {
  chat: Chat;
  /** The searched words, to show where they were found. */
  words: string[];
  selected: boolean;
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
  onBranch: (id: string, index: number) => void;
  onDelete: (id: string) => void;
};

// A saved chat: its name, when and how long, and its buttons. Opened, it shows the conversation.
export default function ChatRow({
  chat: c,
  words,
  selected,
  onToggle,
  onOpen,
  onBranch,
  onDelete,
}: ChatRowProps) {
  const { chats, activeId, busy, togglePin, renameChat } = useChat();
  const [expanded, setExpanded] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null); // the name being typed
  const pinFull = !c.pinned && chats.filter((x) => x.pinned).length >= MAX_PINNED;
  const hit = hitOf(c, words);

  const handleRename = (e: FormEvent) => {
    e.preventDefault();
    renameChat(c.id, renaming);
    setRenaming(null);
  };

  return (
    <div className={`card chatrow ${c.id === activeId ? 'active' : ''}`}>
      <div className="chatline">
        <input
          type="checkbox"
          aria-label={`בחר את ${c.name ?? c.title}`}
          checked={selected}
          onChange={() => onToggle(c.id)}
        />
        <div className="chatmain">
          {renaming !== null ? (
            <form className="orgfilter" onSubmit={handleRename}>
              <input
                className="chatsearch"
                autoFocus
                maxLength={80}
                value={renaming}
                onChange={(e) => setRenaming(e.target.value)}
                aria-label="שם השיחה"
              />
              <button type="submit">שמור</button>
              <button type="button" onClick={() => setRenaming(null)}>
                ביטול
              </button>
            </form>
          ) : (
            <strong>
              <bdi>{c.name ?? c.title}</bdi>
            </strong>
          )}
          <div className="muted small">
            {compactDateTime(c.updatedAt)} · {c.messages.length} הודעות
            {c.branchedFrom && (
              <>
                {' '}
                · ענף מתוך "<bdi>{c.branchedFrom}</bdi>"
              </>
            )}
          </div>
          {hit && (
            <div className="small">
              <bdi>{hit}</bdi>
            </div>
          )}
        </div>
        <div className="orgfilter">
          <button type="button" disabled={busy && c.id !== activeId} onClick={() => onOpen(c.id)}>
            פתח
          </button>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'הסתר' : 'הצג ופצל'}
          </button>
          <button
            type="button"
            aria-pressed={Boolean(c.pinned)}
            disabled={pinFull}
            title={pinFull ? `אפשר לנעוץ עד ${MAX_PINNED} שיחות` : ''}
            onClick={() => togglePin(c.id)}
          >
            {c.pinned ? 'בטל נעיצה' : 'נעץ'}
          </button>
          <button type="button" onClick={() => setRenaming(c.name ?? c.title)}>
            שנה שם
          </button>
          <button type="button" disabled={busy} onClick={() => onDelete(c.id)}>
            מחק
          </button>
        </div>
      </div>

      {expanded && <ChatPreview chat={c} busy={busy} onBranch={onBranch} />}
    </div>
  );
}

// The conversation, with "branch from here" under each answer that is not an error.
function ChatPreview({
  chat: c,
  busy,
  onBranch,
}: {
  chat: Chat;
  busy: boolean;
  onBranch: ChatRowProps['onBranch'];
}) {
  return (
    <div className="chatpreview">
      {c.messages.map((m, i) => (
        <div key={i} className={`msg ${m.role}`}>
          <div className="bubble">
            {m.role === 'assistant' ? <Markdown text={withoutMark(m.content)} /> : m.content}
          </div>
          {m.role === 'assistant' && !isError(m) && (
            <button
              type="button"
              className="branchbtn"
              disabled={busy}
              onClick={() => onBranch(c.id, i)}
            >
              ענף חדש מכאן
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

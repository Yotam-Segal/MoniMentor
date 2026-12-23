import Icon from '@/components/ui/Icon.tsx';
import { useState } from 'react';
import { useChat } from './ChatProvider.tsx';
import ChatMessages from './ChatMessages.tsx';
import ChatComposer from './ChatComposer.tsx';
import { titleOf } from './chat.utils.ts';
import Soldier from '@/components/ui/Soldier.tsx';

// The agent as a floating companion on every page except its own.
export default function ChatPopup({ hidden }: { hidden: boolean }) {
  const { messages, busy, newChat, chats, keepOnArrival } = useChat();
  const [open, setOpen] = useState(false);

  if (hidden) return null;

  if (!open) {
    return (
      <button
        className={`chatfab ${busy ? 'busy' : ''}`}
        onClick={() => setOpen(true)}
        aria-label="פתח שיחה עם בינבוט"
        title="שאל את בינבוט"
      >
        <Soldier size={64} mood={busy ? 'thinking' : undefined} />
      </button>
    );
  }

  return (
    // The composer takes the focus on opening, so Escape reaches the dialog from inside it.
    <section
      className="chatpop"
      role="dialog"
      aria-label="שיחה עם בינבוט"
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      <header>
        <Soldier size={34} />
        <strong>{messages.length ? titleOf(messages) : 'בינבוט'}</strong>
        <span className="actions">
          <button onClick={newChat} disabled={busy} title="שיחה חדשה" aria-label="שיחה חדשה">
            <Icon name="plus" />
          </button>
          <a
            href="#/agent"
            onClick={() => {
              keepOnArrival();
              setOpen(false);
            }}
            title="פתח בגדול בדף הסוכנים"
            aria-label="פתח בגדול בדף הסוכנים"
          >
            <Icon name="expand" />
          </a>
          <button onClick={() => setOpen(false)} title="סגור" aria-label="סגור">
            <Icon name="close" />
          </button>
        </span>
      </header>
      {messages.length ? (
        <ChatMessages />
      ) : (
        <div className="popempty">
          <Soldier size={120} />
          <p>שאל אותי על הצוותים, המשימות והספרינטים.</p>
        </div>
      )}
      <ChatComposer />
      <a className="popall" href="#/chats" onClick={() => setOpen(false)}>
        כל השיחות שלי{chats.length ? ` (${chats.length})` : ''} ←
      </a>
    </section>
  );
}

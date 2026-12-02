import { useEffect, useState } from 'react';
import { ChatComposer, ChatMessages, titleOf, useChat } from './chat.jsx';

const SparkIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true">
    <path d="M10 4c.9 5.1 2.9 7.1 8 8-5.1.9-7.1 2.9-8 8-.9-5.1-2.9-7.1-8-8 5.1-.9 7.1-2.9 8-8Z" />
    <path d="M18.5 2c.4 2.2 1.3 3.1 3.5 3.5-2.2.4-3.1 1.3-3.5 3.5-.4-2.2-1.3-3.1-3.5-3.5 2.2-.4 3.1-1.3 3.5-3.5Z" opacity=".75" />
  </svg>
);

// The agent as a floating companion on every page except its own.
export default function ChatPopup({ hidden }) {
  const { messages, busy, newChat, chats, keepOnArrival } = useChat();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (hidden) return null;

  if (!open) {
    return (
      <button className={`chatfab ${busy ? 'busy' : ''}`} onClick={() => setOpen(true)} aria-label="פתח שיחה עם הסוכן" title="שאל את הסוכן">
        <SparkIcon />
      </button>
    );
  }

  return (
    <section className="chatpop" role="dialog" aria-label="שיחה עם הסוכן">
      <header>
        <strong>{messages.length ? titleOf(messages) : 'MoniMentor'}</strong>
        <span className="actions">
          <button onClick={newChat} disabled={busy} title="שיחה חדשה" aria-label="שיחה חדשה">
            ＋
          </button>
          <a href="#/agent" onClick={() => { keepOnArrival(); setOpen(false); }} title="פתח בגדול בדף הסוכן" aria-label="פתח בגדול בדף הסוכן">
            ⤢
          </a>
          <button onClick={() => setOpen(false)} title="סגור" aria-label="סגור">
            ✕
          </button>
        </span>
      </header>
      {messages.length ? <ChatMessages /> : <p className="popempty">שאל אותי על הצוותים, המשימות והפרויקטים.</p>}
      <ChatComposer />
      <a className="popall" href="#/chats" onClick={() => setOpen(false)}>
        כל השיחות שלי{chats.length ? ` (${chats.length})` : ''} ←
      </a>
    </section>
  );
}

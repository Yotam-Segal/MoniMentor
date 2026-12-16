import { useChat } from '@/chat/ChatProvider.tsx';
import ChatMessages from '@/chat/ChatMessages.tsx';
import ChatComposer from '@/chat/ChatComposer.tsx';
import { titleOf } from '@/chat/chat.utils.ts';
import AgentSidebar from './AgentSidebar.tsx';
import AgentStart from './AgentStart.tsx';

// The agents page: the side bar of agents and chats, and the conversation (or, before it, the start screen).
export default function AgentPage() {
  const { activeId, messages, busy, newChat, deleteChat } = useChat();
  const started = messages.length > 0;

  return (
    <div className="homewrap">
      <AgentSidebar />
      <div className={`app ${started ? 'chatting' : ''}`}>
        {!started && <AgentStart />}
        {started && (
          <>
            <div className="chathead">
              <strong>{titleOf(messages)}</strong>
              <span className="actions">
                <button onClick={newChat} disabled={busy}>
                  ＋ שיחה חדשה
                </button>
                <button onClick={() => deleteChat(activeId)} disabled={busy}>
                  🗑️ נקה שיחה
                </button>
              </span>
            </div>
            <ChatMessages />
          </>
        )}
        <ChatComposer />
      </div>
    </div>
  );
}

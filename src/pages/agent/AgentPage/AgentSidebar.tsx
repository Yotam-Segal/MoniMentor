import Icon from '@/components/ui/Icon.tsx';
import { useChat } from '@/chat/ChatProvider.tsx';
import { MAX_PINNED, type Chat } from '@/chat/chat.store.ts';
import Soldier from '@/components/ui/Soldier.tsx';
import { shortDateTime } from '@/lib/format.ts';
import { SIDEBAR_CHATS, SIDEBAR_GROUPS } from './AgentPage.store.ts';

// New chat, the agents and documents, and the latest chats (pinned first).
export default function AgentSidebar() {
  const { chats, newChat, busy } = useChat();
  // Pinned chats come first; each group keeps its newest-first order.
  const ordered = [...chats.filter((c) => c.pinned), ...chats.filter((c) => !c.pinned)];

  return (
    <aside className="history" aria-label="היסטוריית שיחות">
      <button className="newchat" onClick={newChat} disabled={busy}>
        שיחה חדשה
      </button>
      {SIDEBAR_GROUPS.map((g) => (
        <SidebarGroup key={g.title} group={g} />
      ))}
      <div className="histtitle">היסטוריית שיחות</div>
      {chats.length === 0 && <p className="muted small">עוד אין שיחות. התחל לשאול משהו.</p>}
      <ul>
        {ordered.slice(0, SIDEBAR_CHATS).map((c) => (
          <HistoryItem key={c.id} chat={c} />
        ))}
      </ul>
      {chats.length > 0 && (
        <a className="toollink" href="#/chats">
          כל השיחות ({chats.length}) ←
        </a>
      )}
    </aside>
  );
}

function SidebarGroup({ group }: { group: (typeof SIDEBAR_GROUPS)[number] }) {
  return (
    <>
      <div className="histtitle">{group.title}</div>
      {group.tools.map((t) => (
        <a key={t.href} className="toollink" href={t.href}>
          <Soldier as={t.soldier} size={34} />
          {t.label}
        </a>
      ))}
    </>
  );
}

// A chat in the history: open it, pin it, or delete it.
function HistoryItem({ chat: c }: { chat: Chat }) {
  const { chats, activeId, busy, openChat, togglePin, deleteChat } = useChat();
  const pinnedCount = chats.filter((x) => x.pinned).length;
  const pinFull = !c.pinned && pinnedCount >= MAX_PINNED;
  const pinTitle = c.pinned
    ? 'בטל נעיצה'
    : pinFull
      ? `אפשר לנעוץ עד ${MAX_PINNED} שיחות`
      : 'נעץ שיחה';

  return (
    <li className={`${c.id === activeId ? 'active' : ''} ${c.pinned ? 'pinned' : ''}`}>
      <button
        className="histitem"
        onClick={() => openChat(c.id)}
        disabled={busy && c.id !== activeId}
      >
        <span className="t">{c.name ?? c.title}</span>
        <small>{shortDateTime(c.updatedAt)}</small>
      </button>
      <button
        className="histpin"
        onClick={() => togglePin(c.id)}
        disabled={pinFull}
        aria-pressed={Boolean(c.pinned)}
        aria-label={c.pinned ? 'בטל נעיצה' : 'נעץ שיחה'}
        title={pinTitle}
      >
        <Icon name="pin" />
      </button>
      <button
        className="histdel"
        onClick={() => deleteChat(c.id)}
        disabled={busy}
        title="מחק שיחה"
        aria-label="מחק שיחה"
      >
        <Icon name="close" />
      </button>
    </li>
  );
}

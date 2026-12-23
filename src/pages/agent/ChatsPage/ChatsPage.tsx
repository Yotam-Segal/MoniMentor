import { useState } from 'react';
import { useChat } from '@/chat/ChatProvider.tsx';
import { MAX_CHATS } from '@/chat/chat.store.ts';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import ChatsToolbar from './ChatsToolbar.tsx';
import ChatRow from './ChatRow.tsx';
import { matches, norm } from './ChatsPage.utils.ts';

// Every saved chat: filter, pin, rename, delete several at once, or open one and branch from an answer.
export default function ChatsPage() {
  const { chats, busy, openChat, keepOnArrival, deleteChats, branchFrom } = useChat();
  const [query, setQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [confirming, setConfirming] = useState<string[] | null>(null); // ids waiting for a "yes, delete"

  const words = norm(query).split(/\s+/).filter(Boolean);
  const shown = [...chats.filter((c) => c.pinned), ...chats.filter((c) => !c.pinned)].filter(
    (c) => (!pinnedOnly || c.pinned) && matches(c, words)
  );
  // Only what is on screen can be deleted in bulk, so a filter never hides part of what is removed.
  const chosen = shown.filter((c) => selected.has(c.id)).map((c) => c.id);

  // Changing the filter drops a pending "delete?", which was about what was shown before.
  const handleQuery = (value: string) => {
    setQuery(value);
    setConfirming(null);
  };
  const handlePinnedOnly = () => {
    setPinnedOnly(!pinnedOnly);
    setConfirming(null);
  };
  const handleSelectAll = () =>
    setSelected(chosen.length === shown.length ? new Set() : new Set(shown.map((c) => c.id)));
  const handleToggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const handleDelete = () => {
    deleteChats(confirming);
    setSelected(new Set());
    setConfirming(null);
  };
  // Opening (or branching) goes to the agents page, which keeps that chat instead of starting a new one.
  const handleOpen = (id: string) => {
    openChat(id);
    keepOnArrival();
    window.location.hash = '#/agent';
  };
  const handleBranch = (id: string, index: number) => {
    branchFrom(id, index);
    keepOnArrival();
    window.location.hash = '#/agent';
  };

  return (
    <section className="wide chats">
      <AgentHeader as="chats" title="כל השיחות">
        השיחות נשמרות בדפדפן הזה בלבד: עד {MAX_CHATS} האחרונות, ובנוסף כל שיחה נעוצה.
      </AgentHeader>

      <ChatsToolbar
        query={query}
        onQuery={handleQuery}
        pinnedOnly={pinnedOnly}
        onPinnedOnly={handlePinnedOnly}
        shown={shown.length}
        chosen={chosen.length}
        total={chats.length}
        busy={busy}
        onSelectAll={handleSelectAll}
        onDeleteChosen={() => setConfirming(chosen)}
      />

      {confirming && (
        <div className="orgfilter">
          <strong>
            למחוק {confirming.length === 1 ? 'את השיחה' : `${confirming.length} שיחות`}? אי אפשר
            לשחזר.
          </strong>
          <button type="button" disabled={busy} onClick={handleDelete}>
            כן, למחוק
          </button>
          <button type="button" onClick={() => setConfirming(null)}>
            ביטול
          </button>
        </div>
      )}
      {busy && (
        <p className="muted small">בינבוט עונה כרגע; פתיחה, מחיקה וענף חדש יתאפשרו כשיסיים.</p>
      )}

      {chats.length === 0 && <p className="muted">עוד אין שיחות.</p>}
      {chats.length > 0 && shown.length === 0 && (
        <p className="muted">אין שיחות שמתאימות לסינון.</p>
      )}

      {shown.map((c) => (
        <ChatRow
          key={c.id}
          chat={c}
          words={words}
          selected={selected.has(c.id)}
          onToggle={handleToggle}
          onOpen={handleOpen}
          onBranch={handleBranch}
          onDelete={(id) => setConfirming([id])}
        />
      ))}
    </section>
  );
}

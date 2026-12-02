import { useState } from 'react';
import { MAX_CHATS, MAX_PINNED, useChat } from '../../chat/chat.jsx';
import Markdown from '../../components/ui/Markdown.jsx';
import Soldier from '../../components/ui/Soldier.jsx';

const when = (ts) => new Date(ts).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const norm = (s) => String(s).toLowerCase();

// The part of a message around the first searched word.
const snippet = (text, word) => {
  const at = Math.max(0, norm(text).indexOf(word) - 30);
  return `${at ? '…' : ''}${text.slice(at, at + 110)}${text.length > at + 110 ? '…' : ''}`;
};

export default function ChatsPage() {
  const { chats, activeId, busy, openChat, keepOnArrival, togglePin, deleteChats, renameChat, branchFrom } = useChat();
  const [query, setQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [confirming, setConfirming] = useState(null); // ids waiting for a "yes, delete"
  const [renaming, setRenaming] = useState(null);

  const pinnedCount = chats.filter((c) => c.pinned).length;
  const words = norm(query).split(/\s+/).filter(Boolean);
  // The filter looks at what I wrote (and the chat's name), not at the answers.
  const mine = (c) => c.messages.filter((m) => m.role === 'user').map((m) => m.content);
  const matches = (c) => {
    const text = norm([c.name ?? '', ...mine(c)].join('\n'));
    return words.every((w) => text.includes(w));
  };
  const shown = [...chats.filter((c) => c.pinned), ...chats.filter((c) => !c.pinned)].filter((c) => (!pinnedOnly || c.pinned) && matches(c));
  // Only what is on screen can be deleted in bulk, so a filter never hides part of what is removed.
  const chosen = shown.filter((c) => selected.has(c.id)).map((c) => c.id);

  const toggle = (id) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const open = (id) => {
    openChat(id);
    keepOnArrival();
    window.location.hash = '#/agent';
  };
  const branch = (id, index) => {
    branchFrom(id, index);
    keepOnArrival();
    window.location.hash = '#/agent';
  };
  const remove = () => {
    deleteChats(confirming);
    setSelected(new Set());
    setConfirming(null);
  };

  return (
    <section className="wide chats">
      <a className="back" href="#/agent">← חזרה לסוכנים</a>
      <h1 className="pagetitle withsoldier"><Soldier as="chats" size={56} />כל השיחות</h1>
      <p className="muted">
        השיחות נשמרות בדפדפן הזה בלבד: עד {MAX_CHATS} האחרונות, ובנוסף כל שיחה נעוצה.
      </p>

      <div className="orgfilter">
        <input
          className="chatsearch"
          type="search"
          placeholder="🔍 סינון לפי טקסט ששלחתי"
          aria-label="סינון לפי טקסט ששלחתי"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setConfirming(null);
          }}
        />
        <button type="button" className={pinnedOnly ? 'on' : ''} aria-pressed={pinnedOnly} onClick={() => { setPinnedOnly(!pinnedOnly); setConfirming(null); }}>
          📌 נעוצות בלבד
        </button>
        <button type="button" disabled={!shown.length} onClick={() => setSelected(chosen.length === shown.length ? new Set() : new Set(shown.map((c) => c.id)))}>
          {shown.length && chosen.length === shown.length ? 'נקה בחירה' : 'בחר הכל'}
        </button>
        <button type="button" disabled={!chosen.length || busy} onClick={() => setConfirming(chosen)}>
          🗑️ מחק נבחרות ({chosen.length})
        </button>
        <span className="muted small">{shown.length} מתוך {chats.length}</span>
      </div>

      {confirming && (
        <div className="orgfilter">
          <strong>למחוק {confirming.length === 1 ? 'את השיחה' : `${confirming.length} שיחות`}? אי אפשר לשחזר.</strong>
          <button type="button" disabled={busy} onClick={remove}>כן, למחוק</button>
          <button type="button" onClick={() => setConfirming(null)}>ביטול</button>
        </div>
      )}
      {busy && <p className="muted small">הסוכן עונה כרגע; פתיחה, מחיקה וענף חדש יתאפשרו כשיסיים.</p>}

      {chats.length === 0 && <p className="muted">עוד אין שיחות.</p>}
      {chats.length > 0 && shown.length === 0 && <p className="muted">אין שיחות שמתאימות לסינון.</p>}

      {shown.map((c) => {
        const sent = mine(c);
        const hit = words.length ? sent.find((t) => words.some((w) => norm(t).includes(w))) : null;
        const isOpen = expanded === c.id;
        return (
          <div key={c.id} className={`card chatrow ${c.id === activeId ? 'active' : ''}`}>
            <div className="chatline">
              <input type="checkbox" aria-label={`בחר את ${c.name ?? c.title}`} checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
              <div className="chatmain">
                {renaming?.id === c.id ? (
                  <form
                    className="orgfilter"
                    onSubmit={(e) => {
                      e.preventDefault();
                      renameChat(c.id, renaming.name);
                      setRenaming(null);
                    }}
                  >
                    <input className="chatsearch" autoFocus maxLength={80} value={renaming.name} onChange={(e) => setRenaming({ id: c.id, name: e.target.value })} aria-label="שם השיחה" />
                    <button type="submit">שמור</button>
                    <button type="button" onClick={() => setRenaming(null)}>ביטול</button>
                  </form>
                ) : (
                  <strong><bdi>{c.name ?? c.title}</bdi></strong>
                )}
                <div className="muted small">
                  {when(c.updatedAt)} · {c.messages.length} הודעות
                  {c.branchedFrom && <> · ענף מתוך "<bdi>{c.branchedFrom}</bdi>"</>}
                </div>
                {hit && <div className="small"><bdi>{snippet(hit, words.find((w) => norm(hit).includes(w)))}</bdi></div>}
              </div>
              <div className="orgfilter">
                <button type="button" disabled={busy && c.id !== activeId} onClick={() => open(c.id)}>פתח</button>
                <button type="button" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : c.id)}>{isOpen ? 'הסתר' : 'הצג ופצל'}</button>
                <button type="button" aria-pressed={Boolean(c.pinned)} disabled={!c.pinned && pinnedCount >= MAX_PINNED} title={!c.pinned && pinnedCount >= MAX_PINNED ? `אפשר לנעוץ עד ${MAX_PINNED} שיחות` : ''} onClick={() => togglePin(c.id)}>
                  {c.pinned ? 'בטל נעיצה' : 'נעץ'}
                </button>
                <button type="button" onClick={() => setRenaming({ id: c.id, name: c.name ?? c.title })}>שנה שם</button>
                <button type="button" disabled={busy} onClick={() => setConfirming([c.id])}>מחק</button>
              </div>
            </div>

            {isOpen && (
              <div className="chatpreview">
                {c.messages.map((m, i) => (
                  <div key={i} className={`msg ${m.role}`}>
                    <div className="bubble">{m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}</div>
                    {m.role === 'assistant' && !m.content.startsWith('⚠️') && (
                      <button type="button" className="branchbtn" disabled={busy} onClick={() => branch(c.id, i)}>🌿 ענף חדש מכאן</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

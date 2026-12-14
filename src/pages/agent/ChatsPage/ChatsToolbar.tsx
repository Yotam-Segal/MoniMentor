type ChatsToolbarProps = {
  query: string;
  onQuery: (value: string) => void;
  pinnedOnly: boolean;
  onPinnedOnly: () => void;
  /** How many chats are on screen, how many of them are selected, and how many there are. */
  shown: number;
  chosen: number;
  total: number;
  /** The agent is answering: nothing can be deleted meanwhile. */
  busy: boolean;
  onSelectAll: () => void;
  onDeleteChosen: () => void;
};

// Filter by text or pinned, select all, and delete the selected.
export default function ChatsToolbar(props: ChatsToolbarProps) {
  const { query, onQuery, pinnedOnly, onPinnedOnly, shown, chosen, total } = props;
  const all = shown > 0 && chosen === shown;
  return (
    <div className="orgfilter">
      <input
        className="chatsearch"
        type="search"
        placeholder="🔍 סינון לפי טקסט ששלחתי"
        aria-label="סינון לפי טקסט ששלחתי"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
      />
      <button
        type="button"
        className={pinnedOnly ? 'on' : ''}
        aria-pressed={pinnedOnly}
        onClick={onPinnedOnly}
      >
        📌 נעוצות בלבד
      </button>
      <button type="button" disabled={!shown} onClick={props.onSelectAll}>
        {all ? 'נקה בחירה' : 'בחר הכל'}
      </button>
      <button type="button" disabled={!chosen || props.busy} onClick={props.onDeleteChosen}>
        🗑️ מחק נבחרות ({chosen})
      </button>
      <span className="muted small">
        {shown} מתוך {total}
      </span>
    </div>
  );
}

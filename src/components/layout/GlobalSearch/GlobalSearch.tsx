import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { FILTERS, type SearchType } from './GlobalSearch.store.ts';
import { useSearch } from './useSearch.ts';
import SearchDropdown from './SearchDropdown.tsx';

type GlobalSearchProps = {
  /** Called on Ctrl+K: the field may be tucked away in the narrowed menu. */
  onShortcut?: () => void;
};

// The search at the top of the menu: people, sprints and tasks, by keyboard or mouse.
export default function GlobalSearch({ onShortcut }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState<SearchType>('all');
  const [open, setOpen] = useState(false);
  const search = useSearch(query, type);
  const { flat, active, setActive } = search;
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Clicks and keys anywhere on the page are outside React: close on an outside click, Ctrl+K focuses the field.
  useEffect(() => {
    const onDown = (e: MouseEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        onShortcut?.();
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleDone = () => {
    setOpen(false);
    setQuery('');
    search.forget();
    inputRef.current?.blur();
  };

  const handleType = (value: SearchType) => {
    setType(value);
    search.forget(); // don't show results of the previous filter while loading
    setOpen(true);
    inputRef.current?.focus();
  };

  const handleQuery = (value: string) => {
    setQuery(value);
    if (!value.trim()) search.forget();
    setOpen(true);
  };

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') return handleDone();
    if (!flat.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      window.location.hash = flat[active].href;
      handleDone();
    }
  }

  return (
    <div className="search" ref={boxRef}>
      <select
        value={type}
        aria-label="סוג התוצאות"
        onChange={(e) => handleType(e.target.value as SearchType)}
      >
        {FILTERS.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
      <input
        ref={inputRef}
        type="search"
        value={query}
        placeholder={`🔍 ${FILTERS.find((f) => f.value === type).placeholder}`}
        title="Ctrl+K"
        aria-label="חיפוש כללי"
        onChange={(e) => handleQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
      />
      {open && query.trim() && (search.results || search.failed) && (
        <SearchDropdown search={search} onPick={handleDone} />
      )}
    </div>
  );
}

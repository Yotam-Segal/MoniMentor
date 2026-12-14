import { useState } from 'react';
import type { Section } from '@/router/routes.tsx';
import GlobalSearch from '../GlobalSearch/GlobalSearch.tsx';
import ThemeToggle from '../ThemeToggle.tsx';
import { NAV } from './SideNav.store.ts';

const KEY = 'mm.navCollapsed';
// Without a saved choice, a narrow screen starts with icons only.
const startCollapsed = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) return saved === '1';
  } catch {
    /* storage unavailable */
  }
  return window.innerWidth < 800;
};

// The user's own order of the screens, kept as a list of addresses. Screens it doesn't know go to the end.
const ORDER_KEY = 'mm.navOrder';
const savedOrder = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDER_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};
const inOrder = (items, order) => {
  const place = (item) => (order.includes(item.href) ? order.indexOf(item.href) : order.length);
  return [...items].sort((a, b) => place(a) - place(b));
};

const PATHS = {
  desk: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  agents:
    'M10 5c.8 4.4 2.6 6.2 7 7-4.4.8-6.2 2.6-7 7-.8-4.4-2.6-6.2-7-7 4.4-.8 6.2-2.6 7-7ZM18 3v5M15.5 5.5h5',
  projects: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  initiatives: 'M12 3l9 5-9 5-9-5ZM3 12.5l9 5 9-5M3 17l9 5 9-5',
  worlds: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 12h17M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  org: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  feedback: 'M4 5h16v11H9l-5 4ZM8 9h8M8 12h5',
  connections: 'M9 15l6-6M10.5 6.5l1-1a4.2 4.2 0 0 1 6 6l-1 1M13.5 17.5l-1 1a4.2 4.2 0 0 1-6-6l1-1',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5',
  collapse: 'M7 6l6 6-6 6M13 6l6 6-6 6',
  expand: 'M17 6l-6 6 6 6M11 6l-6 6 6 6',
};

const Icon = ({ name }) => (
  <svg
    viewBox="0 0 24 24"
    width="21"
    height="21"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={PATHS[name]} />
  </svg>
);

// The side navigation. It can be narrowed to icons only, to leave the room to the screen itself.
type SideNavProps = {
  /** The menu item of the screen on show, lit up. */
  section?: Section;
};

export default function SideNav({ section }: SideNavProps) {
  const [collapsed, setCollapsed] = useState(startCollapsed);

  const choose = (value) => {
    setCollapsed(value);
    try {
      localStorage.setItem(KEY, value ? '1' : '0');
    } catch {
      /* the choice just won't be remembered */
    }
  };
  const openSearch = () => {
    choose(false);
    setTimeout(() => document.querySelector<HTMLInputElement>('.nav .search input')?.focus(), 0);
  };
  const toggleLabel = collapsed ? 'הרחב תפריט' : 'כווץ תפריט';

  const [order, setOrder] = useState(savedOrder);
  const [drag, setDrag] = useState(null); // while dragging: the dragged address and the order to go back to
  const sorted = inOrder(NAV, order);
  const keep = (next) => {
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(next));
    } catch {
      /* the order just won't be remembered */
    }
  };
  // The list with `href` moved to position `to`.
  const moved = (href, to) => {
    const next = sorted.map((n) => n.href).filter((h) => h !== href);
    next.splice(to, 0, href);
    return next;
  };
  const startDrag = (href) => (e) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', href);
    setDrag({ href, before: order });
  };
  // The list rearranges while the item is held over it, so what is seen is what will be kept.
  const dragOver = (index) => (e) => {
    if (drag && sorted[index].href !== drag.href) setOrder(moved(drag.href, index));
  };
  const endDrag = (e) => {
    if (e.dataTransfer.dropEffect === 'none')
      setOrder(drag?.before ?? order); // let go outside the list
    else keep(sorted.map((n) => n.href));
    setDrag(null);
  };
  const allowDrop = (e) => drag && e.preventDefault();
  // The same without a mouse: Alt with the up and down arrows.
  const nudge = (href, index) => (e) => {
    const to = index + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0);
    if (!e.altKey || to === index) return;
    e.preventDefault();
    if (to < 0 || to >= sorted.length) return;
    const link = e.currentTarget;
    const next = moved(href, to);
    setOrder(next);
    keep(next);
    setTimeout(() => link.focus(), 0);
  };

  return (
    <nav className={`nav ${collapsed ? 'collapsed' : ''}`}>
      <a className="brand" href="#/" title="לשולחן העבודה">
        <img className="logo" src="/favicon.svg" alt="" width="36" height="36" />
        <span className="name">MoniMentor</span>
      </a>
      {collapsed && (
        <button
          type="button"
          className="navbtn"
          onClick={openSearch}
          title="חיפוש (Ctrl+K)"
          aria-label="חיפוש"
        >
          <Icon name="search" />
        </button>
      )}
      <GlobalSearch onShortcut={() => choose(false)} />
      <div className="links" onDragOver={allowDrop} onDrop={(e) => e.preventDefault()}>
        {sorted.map((n, i) => (
          <a
            key={n.href}
            href={n.href}
            className={`${n.section === section ? 'active' : ''} ${drag?.href === n.href ? 'dragging' : ''}`}
            title={`${collapsed ? `${n.label} · ` : ''}גררו כדי לשנות את הסדר (או Alt עם החצים)`}
            aria-label={n.label}
            draggable
            onDragStart={startDrag(n.href)}
            onDragEnter={allowDrop}
            onDragOver={dragOver(i)}
            onDragEnd={endDrag}
            onKeyDown={nudge(n.href, i)}
          >
            <Icon name={n.icon} />
            <span className="label">{n.label}</span>
          </a>
        ))}
      </div>
      <ThemeToggle />
      <button
        type="button"
        className="navbtn navtoggle"
        onClick={() => choose(!collapsed)}
        aria-expanded={!collapsed}
        title={toggleLabel}
        aria-label={toggleLabel}
      >
        <Icon name={collapsed ? 'expand' : 'collapse'} />
        <span className="label">{toggleLabel}</span>
      </button>
    </nav>
  );
}

import { useState } from 'react';
import type { Section } from '@/router/routes.tsx';
import { useReady } from '@/components/schedules/ReadyProvider.tsx';
import Icon from '@/components/ui/Icon.tsx';
import GlobalSearch from '../GlobalSearch/GlobalSearch.tsx';
import ThemeToggle from '../ThemeToggle.tsx';
import { NAV, type NavItem } from './SideNav.store.ts';
import Logo from './Logo.tsx';
import styles from './SideNav.module.css';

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

// The side navigation. It can be narrowed to icons only, to leave the room to the screen itself.
type SideNavProps = {
  /** The menu item of the screen on show, lit up. */
  section?: Section;
};

export default function SideNav({ section }: SideNavProps) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const unread = useReady().ready?.unread ?? 0;
  // The desk is where the documents wait, so its item carries their number.
  const waiting = (item: NavItem) => (item.section === 'desk' ? unread : 0);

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
      <a className="brand" href="#/" title="לשולחן העבודה" aria-label="בינה – לשולחן העבודה">
        <Logo />
        {/* The logo is the letter Bet, so only the rest of "בינה" is written. */}
        <span className="name">ינה</span>
      </a>
      {collapsed && (
        <button
          type="button"
          className="navbtn"
          onClick={openSearch}
          title="חיפוש (Ctrl+K)"
          aria-label="חיפוש"
        >
          <Icon name="search" size={21} />
        </button>
      )}
      <GlobalSearch onShortcut={() => choose(false)} />
      <div className="links" onDragOver={allowDrop} onDrop={(e) => e.preventDefault()}>
        {sorted.map((n, i) => (
          <a
            key={n.href}
            href={n.href}
            data-section={n.section}
            className={`${n.section === section ? 'active' : ''} ${drag?.href === n.href ? 'dragging' : ''}`}
            title={`${collapsed ? `${n.label} · ` : ''}גררו כדי לשנות את הסדר (או Alt עם החצים)`}
            aria-label={waiting(n) ? `${n.label}, ${waiting(n)} מסמכים חדשים` : n.label}
            draggable
            onDragStart={startDrag(n.href)}
            onDragEnter={allowDrop}
            onDragOver={dragOver(i)}
            onDragEnd={endDrag}
            onKeyDown={nudge(n.href, i)}
          >
            <Icon name={n.icon} size={21} />
            <span className="label">{n.label}</span>
            {waiting(n) > 0 && (
              <span className={collapsed ? `${styles.count} ${styles.corner}` : styles.count}>
                {waiting(n)}
              </span>
            )}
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
        <Icon name={collapsed ? 'unfold' : 'collapse'} size={21} />
        <span className="label">{toggleLabel}</span>
      </button>
    </nav>
  );
}

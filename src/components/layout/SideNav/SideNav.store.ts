import type { Section } from '@/router/routes.tsx';

export type NavItem = { section: Section; href: string; icon: string; label: string };

// The side menu's items, in their default order (the user can drag them into another).
export const NAV: NavItem[] = [
  { section: 'desk', href: '#/', icon: 'desk', label: 'שולחן עבודה' },
  { section: 'agents', href: '#/agent', icon: 'agents', label: 'סוכנים' },
  { section: 'initiatives', href: '#/initiatives', icon: 'initiatives', label: 'פרויקטים' },
  { section: 'projects', href: '#/projects', icon: 'projects', label: 'ספרינטים' },
  { section: 'worlds', href: '#/worlds', icon: 'worlds', label: 'עולמות תוכן' },
  { section: 'org', href: '#/org', icon: 'org', label: 'מבנה ארגוני' },
  { section: 'feedback', href: '#/feedback', icon: 'feedback', label: 'משוב' },
  { section: 'connections', href: '#/connections', icon: 'connections', label: 'חיבורים' },
];

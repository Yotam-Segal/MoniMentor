import type { IconName } from '@/components/ui/Icon.tsx';
import type { SearchResults } from '@shared/types.ts';

export type SearchGroup = {
  key: keyof SearchResults;
  label: string;
  icon: IconName;
  href: (id: string) => string;
};

// The groups of results, in the order they are shown.
export const GROUPS: SearchGroup[] = [
  { key: 'people', label: 'עובדים', icon: 'person', href: (id) => `#/person/${id}` },
  { key: 'projects', label: 'ספרינטים', icon: 'projects', href: (id) => `#/project/${id}` },
  { key: 'tasks', label: 'משימות', icon: 'task', href: (id) => `#/task/${id}` },
];

export type SearchType = 'all' | keyof SearchResults;

// What the search can be narrowed to, and what the field suggests for each.
export const FILTERS: { value: SearchType; label: string; placeholder: string }[] = [
  { value: 'all', label: 'כללי', placeholder: 'עובד, ספרינט או משימה' },
  { value: 'people', label: 'עובד', placeholder: 'שם, תפקיד, עיר או מיומנות' },
  { value: 'tasks', label: 'משימה', placeholder: 'מספר, כותרת או אחראי' },
  { value: 'projects', label: 'ספרינט', placeholder: 'שם או תיאור' },
];

/** How long typing has to pause before searching. */
export const DEBOUNCE_MS = 180;

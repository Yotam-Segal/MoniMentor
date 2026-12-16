import { useState } from 'react';
import { useApi, useDebounce } from '@/lib/hooks.ts';
import type { SearchResults } from '@shared/types.ts';
import { DEBOUNCE_MS, GROUPS, type SearchType } from './GlobalSearch.store.ts';

/** A hit with its group and the page it leads to, in the order the list shows them. */
export type FlatHit = SearchResults['people'][number] & {
  group: (typeof GROUPS)[number];
  href: string;
};

// Searches as the user types: after a pause, and only the newest query's answer is shown.
export function useSearch(query: string, type: SearchType) {
  const settled = useDebounce(`${type}\n${query}`, DEBOUNCE_MS);
  const [settledType, settledQuery] = settled.split('\n');
  const url = settledQuery.trim()
    ? `/api/search?q=${encodeURIComponent(settledQuery)}&type=${settledType}`
    : null;
  // The answer is kept while a longer query loads, so the list does not blink while typing.
  // `shownFor` says which filter it belongs to: after a change of filter, or an emptied field, it is not shown.
  const [shownFor, setShownFor] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const { data, error } = useApi<SearchResults>(url, {
    keep: true,
    onLoad: () => {
      setShownFor(settledType);
      setActive(0);
    },
  });

  const results = query.trim() && shownFor === type ? data : null;
  const flat: FlatHit[] = results
    ? GROUPS.flatMap((g) => results[g.key].map((r) => ({ ...r, group: g, href: g.href(r.id) })))
    : [];

  return {
    results,
    flat,
    failed: Boolean(error) && Boolean(query.trim()),
    active,
    setActive,
    /** Forgets the shown answer, e.g. when the field was emptied or the filter changed. */
    forget: () => setShownFor(null),
  };
}

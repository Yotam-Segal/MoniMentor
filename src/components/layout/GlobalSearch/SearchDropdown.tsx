import Icon from '@/components/ui/Icon.tsx';
import { STATUS_HE } from '@/charts/status.ts';
import type { TaskStatus } from '@shared/types.ts';
import { GROUPS } from './GlobalSearch.store.ts';
import type { useSearch } from './useSearch.ts';

type SearchDropdownProps = {
  search: ReturnType<typeof useSearch>;
  /** A hit was clicked. */
  onPick: () => void;
};

// A task's subtitle ends with its status in English; it is shown in Hebrew.
const hebrewStatus = (subtitle: string) =>
  subtitle.replace(
    /(In Progress|In Review|To Do|Blocked|Done)$/,
    (s) => STATUS_HE[s as TaskStatus]
  );

// The hits under the field, by group; the one chosen with the arrows is marked.
export default function SearchDropdown({ search, onPick }: SearchDropdownProps) {
  const { results, flat, failed, active, setActive } = search;
  return (
    <div className="searchdrop">
      {failed && <p className="err">החיפוש נכשל</p>}
      {!failed && flat.length === 0 && <p className="muted">לא נמצאו תוצאות.</p>}
      {!failed &&
        GROUPS.filter((g) => results?.[g.key].length).map((g) => (
          <div key={g.key}>
            <div className="searchgroup">{g.label}</div>
            {results[g.key].map((r) => {
              const index = flat.findIndex((hit) => hit.group === g && hit.id === r.id);
              return (
                <a
                  key={r.id}
                  href={g.href(r.id)}
                  className={index === active ? 'active' : ''}
                  onMouseEnter={() => setActive(index)}
                  onClick={onPick}
                >
                  <Icon name={g.icon} />
                  <span className="txt">
                    <b>{r.title}</b>
                    <small>{hebrewStatus(r.subtitle)}</small>
                  </span>
                </a>
              );
            })}
          </div>
        ))}
    </div>
  );
}

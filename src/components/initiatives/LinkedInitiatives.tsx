import { useApi } from '@/lib/hooks.ts';
import type { NamedRef } from '@shared/types.ts';

// The projects that a sprint or a content world belongs to. `query` is "sprint=ID" or "world=ID".
export default function LinkedInitiatives({ query }: { query: string }) {
  const { data: list, error } = useApi<NamedRef[]>(`/api/initiatives?${query}`);

  return (
    <div className="card">
      <h2>🗂️ פרויקטים מקושרים</h2>
      {error && <p className="err">⚠️ {error}</p>}
      {list?.length === 0 && (
        <p className="muted">
          לא מקושר לפרויקט. <a href="#/initiatives">למסך הפרויקטים</a>
        </p>
      )}
      {list?.length > 0 && query.startsWith('world=') && (
        <p className="muted small">הסוכנים של הספרינטים בפרויקטים האלה משתמשים גם בעולם הזה.</p>
      )}
      {list?.length > 0 && (
        <p className="small">
          {list.map((x) => (
            <a key={x.id} className="worldlink" href={`#/initiative/${x.id}`}>
              {x.name} ←
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

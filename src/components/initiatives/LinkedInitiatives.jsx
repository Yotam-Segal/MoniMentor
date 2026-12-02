import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

// The projects that a sprint or a content world belongs to. `query` is "sprint=ID" or "world=ID".
export default function LinkedInitiatives({ query }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('GET', `/api/initiatives?${query}`).then(setList).catch((e) => setError(e.message));
  }, [query]);

  return (
    <div className="card">
      <h2>🗂️ פרויקטים מקושרים</h2>
      {error && <p className="err">⚠️ {error}</p>}
      {list?.length === 0 && <p className="muted">לא מקושר לפרויקט. <a href="#/initiatives">למסך הפרויקטים</a></p>}
      {list?.length > 0 && query.startsWith('world=') && <p className="muted small">הסוכנים של הספרינטים בפרויקטים האלה משתמשים גם בעולם הזה.</p>}
      {list?.length > 0 && (
        <p className="small">
          {list.map((x) => <a key={x.id} className="worldlink" href={`#/initiative/${x.id}`}>{x.name} ←</a>)}
        </p>
      )}
    </div>
  );
}

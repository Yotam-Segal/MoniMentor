import Markdown from '@/components/ui/Markdown.tsx';
import { dateTime } from '@/lib/format.ts';
import type { ScheduleResult } from '@shared/types.ts';

// What the runs produced, newest first and open.
export default function ScheduleResults({ results }: { results: ScheduleResult[] }) {
  return (
    <div>
      {results.length === 0 && <p className="muted">אין עדיין תוצרים.</p>}
      {results.map((r, i) => (
        <details key={r.at} open={i === 0}>
          <summary>
            {dateTime(r.at)} {!r.ok && <span className="err">נכשלה</span>}{' '}
            {r.mode === 'mock' && <span className="muted">(נתוני דמה)</span>}
          </summary>
          {r.note && <p className="err small">{r.note}</p>}
          {r.ok ? <Markdown text={r.markdown} /> : <p className="err">{r.error}</p>}
        </details>
      ))}
    </div>
  );
}

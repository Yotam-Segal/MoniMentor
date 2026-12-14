import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import PageStatus from '@/components/ui/PageStatus.tsx';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import type { FeedbackItem } from '@shared/types.ts';
import FeedbackSummary from './FeedbackSummary.tsx';
import FeedbackEntry from './FeedbackEntry.tsx';
import { exportCsv } from './FeedbackPage.utils.ts';

type RatingFilter = 'all' | FeedbackItem['rating'];

// Every rated chat answer: how satisfied, why not, and each question with its answer.
export default function FeedbackPage() {
  const { data: items, error } = useApi<FeedbackItem[]>('/api/feedback');
  const [filter, setFilter] = useState<RatingFilter>('all');

  if (!items) return <PageStatus error={error} />;

  const shown = items.filter((f) => filter === 'all' || f.rating === filter);

  return (
    <section className="wide">
      <AgentHeader as="feedback" title="משוב על תשובות" back={false}>
        כל תשובה שדורגה בצ'אט, כדי לראות מה עובד ומה צריך לשפר.
      </AgentHeader>

      <FeedbackSummary items={items} />

      <div className="orgfilter">
        <label htmlFor="ffilter">הצג:</label>
        <select
          id="ffilter"
          value={filter}
          onChange={(e) => setFilter(e.target.value as RatingFilter)}
        >
          <option value="all">הכל</option>
          <option value="up">לייקים בלבד</option>
          <option value="down">דיסלייקים בלבד</option>
        </select>
        <button type="button" onClick={() => exportCsv(shown)} disabled={!shown.length}>
          ייצוא ל-CSV
        </button>
      </div>

      {shown.length === 0 && <p className="muted">אין עדיין משוב להצגה.</p>}
      {shown.map((f) => (
        <FeedbackEntry key={f.id} item={f} />
      ))}
    </section>
  );
}

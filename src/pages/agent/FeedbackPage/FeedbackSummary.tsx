import { REASONS } from '@/chat/Rating.tsx';
import Card from '@/components/ui/Card.tsx';
import Stat from '@/components/ui/Stat.tsx';
import type { FeedbackItem } from '@shared/types.ts';

// The totals, and the reasons given for a dislike, most common first.
export default function FeedbackSummary({ items }: { items: FeedbackItem[] }) {
  const up = items.filter((f) => f.rating === 'up').length;
  const reasons = REASONS.map((r) => ({ r, n: items.filter((f) => f.reason === r).length }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n);

  return (
    <>
      <div className="stats">
        <Stat tone="blue" value={items.length} label="תשובות שדורגו" />
        <Stat tone="good" value={up} label="לייקים" />
        <Stat tone="danger" value={items.length - up} label="דיסלייקים" />
        <Stat
          tone="violet"
          value={items.length ? `${Math.round((up / items.length) * 100)}%` : '—'}
          label="שביעות רצון"
        />
      </div>
      {reasons.length > 0 && (
        <Card title="סיבות לדיסלייק">
          <ul className="plain">
            {reasons.map((x) => (
              <li key={x.r}>
                {x.r}: <b>{x.n}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

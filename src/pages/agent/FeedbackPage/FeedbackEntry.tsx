import Card from '@/components/ui/Card.tsx';
import Markdown from '@/components/ui/Markdown.tsx';
import { shortDateTime } from '@/lib/format.ts';
import type { FeedbackItem } from '@shared/types.ts';

// One rated answer: the rating and when, the question, and the answer folded away.
export default function FeedbackEntry({ item: f }: { item: FeedbackItem }) {
  return (
    <Card>
      <div className="muted small">
        {f.rating === 'up' ? 'לייק' : 'דיסלייק'} · {shortDateTime(f.at)}
        {f.reason && ` · ${f.reason}`}
      </div>
      <p>
        <strong>{f.question}</strong>
      </p>
      <details>
        <summary>הצג תשובה</summary>
        <Markdown text={f.answer} />
      </details>
    </Card>
  );
}

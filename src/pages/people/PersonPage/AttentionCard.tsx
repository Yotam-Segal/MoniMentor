import Card from '@/components/ui/Card.tsx';
import type { AttentionItem, PersonView } from '@shared/types.ts';
import { SEVERITY_LABEL } from './PersonPage.store.ts';

// Blocked, late and overloaded: the person's own, and for a manager everyone's below them.
export default function AttentionCard({ person }: { person: PersonView }) {
  return (
    <Card title="🔔 דורש קשב עכשיו">
      {person.attention.length === 0 && <p className="muted">אין פריטים דחופים 🎉</p>}
      <ul className="plain">
        {person.attention.map((item, i) => (
          <li key={i} className={`att ${item.severity}`}>
            <span className="badge">{SEVERITY_LABEL[item.severity]}</span>
            <AttentionText item={item} personId={person.id} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

// Leads to the task, or to the other person it is about. About the person themself it is plain text.
function AttentionText({ item, personId }: { item: AttentionItem; personId: string }) {
  if (item.ticket) return <a href={`#/task/${item.ticket}`}>{item.text}</a>;
  if (item.personId !== personId) return <a href={`#/person/${item.personId}`}>{item.text}</a>;
  return <>{item.text}</>;
}

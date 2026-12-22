import Card from '@/components/ui/Card.tsx';
import { weekdayDate } from '@/lib/format.ts';
import type { MeetingListItem } from '@shared/types.ts';
import styles from './MeetingsPage.module.css';

type MeetingListProps = {
  title: string;
  meetings: MeetingListItem[];
  /** Said when there are no meetings. */
  empty: string;
};

// Meetings as rows, each leading to its page, with what was already written for it.
export default function MeetingList({ title, meetings, empty }: MeetingListProps) {
  return (
    <Card title={title}>
      {meetings.length === 0 && <p className="muted">{empty}</p>}
      <ul className="plain">
        {meetings.map((m) => (
          <li key={m.id}>
            <a className={styles.row} href={`#/meeting/${encodeURIComponent(m.id)}`}>
              <span className={styles.when}>
                {weekdayDate(m.date)} · {m.start}
              </span>
              <span className={styles.what}>
                <b>{m.title}</b>
                {m.with.length > 0 && <small className="muted">עם {m.with.join(', ')}</small>}
              </span>
              {m.hasBriefing && <span className={styles.tag}>יש תדריך</span>}
              {m.hasNote && <span className={styles.tag}>יש סיכום</span>}
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

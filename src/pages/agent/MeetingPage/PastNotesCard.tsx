import MeetingLink from '@/components/people/MeetingLink.tsx';
import Markdown from '@/components/ui/Markdown.tsx';
import Card from '@/components/ui/Card.tsx';
import { longDate } from '@/lib/format.ts';
import type { MeetingPrep } from '@shared/types.ts';
import styles from './MeetingPage.module.css';

// Summaries of earlier meetings that bear on this one; the first is open.
export default function PastNotesCard({ notes }: { notes: MeetingPrep['pastNotes'] }) {
  return (
    <Card title="סיכומים של פגישות קודמות">
      {notes.length === 0 && (
        <p className="muted">
          עוד אין סיכומים שקשורים לפגישה הזו. אפשר לכתוב סיכום בדף של{' '}
          <a href="#/meetings">פגישה שהייתה</a>.
        </p>
      )}
      {notes.map((n, i) => (
        <details key={n.meetingId} className={styles.pastNote} open={i === 0}>
          <summary>
            <b>{n.title}</b> <span className="muted">· {longDate(n.date)}</span>
          </summary>
          <Markdown text={n.text} />
          <MeetingLink id={n.meetingId}>לדף הפגישה</MeetingLink>
        </details>
      ))}
    </Card>
  );
}

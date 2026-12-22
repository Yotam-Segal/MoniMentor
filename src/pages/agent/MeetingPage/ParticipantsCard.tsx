import { linkTasks } from '@/components/projects/TaskLink.tsx';
import Avatar from '@/components/ui/Avatar.tsx';
import Card from '@/components/ui/Card.tsx';
import { shortDate } from '@/lib/format.ts';
import type { MeetingParticipant } from '@shared/types.ts';
import { MAX_ATTENTION } from './MeetingPage.store.ts';
import styles from './MeetingPage.module.css';

type ParticipantsCardProps = {
  participants: MeetingParticipant[];
  /** Names of the invited whom the system does not know. */
  others: string[];
};

// Who I am about to talk to, and what is on their plate.
export default function ParticipantsCard({ participants, others }: ParticipantsCardProps) {
  return (
    <Card title="עם מי נפגשים">
      {participants.length === 0 && others.length === 0 && (
        <p className="muted">ביומן לא רשומים משתתפים נוספים.</p>
      )}
      <div className={styles.people}>
        {participants.map((p) => (
          <Participant key={p.id} person={p} />
        ))}
      </div>
      {others.length > 0 && (
        <p className="muted">מוזמנים שאין עליהם מידע במערכת: {others.join(', ')}</p>
      )}
    </Card>
  );
}

function Participant({ person: p }: { person: MeetingParticipant }) {
  const rest = p.attention.length - MAX_ATTENTION;
  return (
    <div className={styles.person}>
      <Avatar person={p} size={40} />
      <div>
        <a href={`#/person/${p.id}`}>
          <b>{p.fullName}</b>
        </a>
        <div className="muted">{[p.role, p.teamName].filter(Boolean).join(' · ')}</div>
        <small className="muted">
          {p.openTickets} משימות פתוחות ({p.openPoints} נק׳)
          {p.lastMet && ` · נפגשתם לאחרונה ב-${shortDate(p.lastMet)}`}
        </small>
        <ul className={styles.attention}>
          {p.attention.slice(0, MAX_ATTENTION).map((a) => (
            <li key={a.text}>{linkTasks(a.text)}</li>
          ))}
        </ul>
        {rest > 0 && (
          <a className="small" href={`#/person/${p.id}`}>
            ועוד {rest}
          </a>
        )}
      </div>
    </div>
  );
}

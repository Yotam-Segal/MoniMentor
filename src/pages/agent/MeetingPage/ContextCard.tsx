import HealthBadge from '@/components/projects/ProjectHealth/HealthBadge.tsx';
import Card from '@/components/ui/Card.tsx';
import { shortDate } from '@/lib/format.ts';
import type { MeetingPrep, NamedRef } from '@shared/types.ts';
import styles from './MeetingPage.module.css';

// What the briefing is based on: the sprints, projects and content worlds found relevant.
export default function ContextCard({ prep }: { prep: MeetingPrep }) {
  return (
    <Card title="הרקע שההכנה מתבססת עליו">
      {prep.sprints.length === 0 && <p className="muted">לא נמצאו ספרינטים שקשורים לפגישה.</p>}
      <ul className="plain">
        {prep.sprints.map((s) => (
          <li key={s.id} className={styles.task}>
            <span>
              <a href={`#/project/${s.id}`}>{s.name}</a>
              <small className="muted">
                {' '}
                · {s.progress}% הושלם · יעד {shortDate(s.target)}
              </small>
            </span>
            <HealthBadge health={s.health} />
          </li>
        ))}
      </ul>
      <Links title="פרויקטים" items={prep.initiatives} path="initiative" />
      <Links title="עולמות תוכן" items={prep.worlds} path="world" />
    </Card>
  );
}

type LinksProps = {
  title: string;
  items: NamedRef[];
  /** The screen of one item, e.g. `world` for `#/world/:id`. */
  path: string;
};

function Links({ title, items, path }: LinksProps) {
  if (items.length === 0) return null;
  return (
    <p className={styles.links}>
      <span className="muted">{title}:</span>
      {items.map((x) => (
        <a key={x.id} href={`#/${path}/${x.id}`}>
          {x.name}
        </a>
      ))}
    </p>
  );
}

import Avatar from '@/components/ui/Avatar.tsx';
import BackLink from '@/components/ui/BackLink.tsx';
import type { PersonView } from '@shared/types.ts';

// Photo, name, role, manager and training, and the way to the person's schedule.
export default function PersonHeader({ person: p }: { person: PersonView }) {
  return (
    <>
      {!p.isMe && <BackLink href="#/org" label="חזרה למבנה ארגוני" />}
      <header className="profile">
        <Avatar person={p} size={88} />
        <div>
          <h1 className="pagetitle">{p.isMe ? 'שולחן עבודה' : p.fullName}</h1>
          <div className="muted">{[p.fullName, p.role, p.city].filter(Boolean).join(' · ')}</div>
          {p.manager && (
            <div className="muted">
              כפוף ל: <a href={`#/person/${p.manager.id}`}>{p.manager.fullName}</a>
            </div>
          )}
          <div className="muted small">{p.training}</div>
          <a className="schedbtn" href={`#/schedule/${p.isMe ? 'me' : p.id}`}>
            🗓️ לוח זמנים וקיבולת
          </a>
        </div>
      </header>
    </>
  );
}

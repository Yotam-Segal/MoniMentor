import Card from '@/components/ui/Card.tsx';
import HealthBadge from '@/components/projects/ProjectHealth/HealthBadge.tsx';
import type { InitiativePageData } from '@shared/types.ts';
import LinkBox, { type LinkProps } from './LinkBox.tsx';

type SprintLinksProps = LinkProps & { sprints: InitiativePageData['allSprints'] };

// Every sprint, to tick those of the project. A linked one shows its health and progress.
export default function SprintLinks({ sprints, ...link }: SprintLinksProps) {
  return (
    <Card className="addmeeting" title="🚀 ספרינטים">
      {sprints.length === 0 && <p className="muted">אין ספרינטים להצגה.</p>}
      {sprints.length > 0 && (
        <fieldset className="invitees">
          <legend>סמנו את הספרינטים של הפרויקט</legend>
          {sprints.map((s) => (
            <label key={s.id}>
              <LinkBox kind="sprints" value={s.id} {...link} />
              {s.name}
              {link.linked.includes(s.id) && (
                <>
                  <HealthBadge health={s.health} />
                  <small className="muted">
                    {s.progress}% · {s.donePoints}/{s.totalPoints} נק׳
                  </small>
                  <a className="worldlink" href={`#/project/${s.id}`}>
                    פתח ←
                  </a>
                </>
              )}
            </label>
          ))}
        </fieldset>
      )}
    </Card>
  );
}

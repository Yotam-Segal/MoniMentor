import Card from '@/components/ui/Card.tsx';
import type { InitiativePageData } from '@shared/types.ts';
import LinkBox, { type LinkProps } from './LinkBox.tsx';

type WorldLinksProps = LinkProps & { worlds: InitiativePageData['allWorlds'] };

export default function WorldLinks({ worlds, ...link }: WorldLinksProps) {
  return (
    <Card className="addmeeting" title="🌍 עולמות תוכן">
      {worlds.length === 0 && (
        <p className="muted">
          עוד אין עולמות תוכן. <a href="#/worlds">ליצירת עולם</a>
        </p>
      )}
      {worlds.length > 0 && (
        <fieldset className="invitees">
          <legend>סמנו את עולמות התוכן של הפרויקט</legend>
          {worlds.map((w) => (
            <label key={w.id}>
              <LinkBox kind="worlds" value={w.id} {...link} />
              {w.name}
              <a className="worldlink" href={`#/world/${w.id}`}>
                פתח ←
              </a>
            </label>
          ))}
        </fieldset>
      )}
    </Card>
  );
}

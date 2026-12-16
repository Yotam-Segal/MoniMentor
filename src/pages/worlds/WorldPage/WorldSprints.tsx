import Card from '@/components/ui/Card.tsx';
import type { WorldPageData } from '@shared/types.ts';

type WorldSprintsProps = {
  page: WorldPageData;
  busy: boolean;
  onLink: (projectId: string, on: boolean) => void;
};

// Which sprints' agents read this world, with links to those ticked.
export default function WorldSprints({ page, busy, onLink }: WorldSprintsProps) {
  const linked = page.world.projects;
  return (
    <Card className="addmeeting" title="🚀 ספרינטים מקושרים">
      <fieldset className="invitees">
        <legend>הסוכנים של הספרינטים המסומנים ישתמשו בעולם הזה</legend>
        {page.allProjects.map((p) => (
          <label key={p.id}>
            <input
              type="checkbox"
              checked={linked.some((x) => x.id === p.id)}
              disabled={busy}
              onChange={(e) => onLink(p.id, e.target.checked)}
            />
            {p.name}
          </label>
        ))}
      </fieldset>
      {linked.length > 0 && (
        <p className="small">
          {linked.map((p) => (
            <a key={p.id} className="worldlink" href={`#/project/${p.id}`}>
              {p.name} ←
            </a>
          ))}
        </p>
      )}
    </Card>
  );
}

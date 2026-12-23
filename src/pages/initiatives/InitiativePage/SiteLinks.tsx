import Card from '@/components/ui/Card.tsx';
import type { InitiativePageData } from '@shared/types.ts';
import LinkBox, { type LinkProps } from './LinkBox.tsx';

type SiteLinksProps = LinkProps & { sites: InitiativePageData['allSites'] };

// The Matomo sites to tick: their usage graphs then appear among the project's graphs.
export default function SiteLinks({ sites, ...link }: SiteLinksProps) {
  return (
    <Card className="addmeeting" title="נתוני שימוש מ-Matomo">
      {sites.length === 0 && (
        <p className="muted">עוד אין חיבור ל-Matomo. כרגע נתוני שימוש זמינים רק בנתוני הדמה.</p>
      )}
      {sites.length > 0 && (
        <fieldset className="invitees">
          <legend>סמנו את האתרים של המערכת. גרפי השימוש יופיעו בין הגרפים של הפרויקט</legend>
          {sites.map((site) => (
            <label key={site.id}>
              <LinkBox kind="sites" value={site.id} {...link} />
              <bdi>{site.name}</bdi>
              <small className="muted">
                {site.visits.toLocaleString('he-IL')} ביקורים ב-30 יום
              </small>
            </label>
          ))}
        </fieldset>
      )}
    </Card>
  );
}

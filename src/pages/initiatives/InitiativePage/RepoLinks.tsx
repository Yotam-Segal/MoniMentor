import Card from '@/components/ui/Card.tsx';
import TaskLink from '@/components/projects/TaskLink.tsx';
import { compactDate } from '@/lib/format.ts';
import type { InitiativePageData } from '@shared/types.ts';
import LinkBox, { type LinkProps } from './LinkBox.tsx';

type RepoLinksProps = LinkProps &
  Pick<InitiativePageData, 'commits'> & { repos: InitiativePageData['allRepos'] };

// The Git repositories to tick, and the latest commits of those ticked.
export default function RepoLinks({ repos, commits, ...link }: RepoLinksProps) {
  return (
    <Card className="addmeeting" title="פרויקטים מה-Git">
      {repos.length === 0 && (
        <p className="muted">
          לא נמצאו מאגרים. <a href="#/settings/connections">לחיבור GitLab או GitHub</a>
        </p>
      )}
      {repos.length > 0 && (
        <fieldset className="invitees">
          <legend>סמנו את המאגרים הרלוונטיים לפרויקט</legend>
          {repos.map((r) => (
            <label key={r.name}>
              <LinkBox kind="repos" value={r.name} {...link} />
              <bdi>{r.name}</bdi>
              <small className="muted">
                {r.commits
                  ? `${r.commits} קומיטים · אחרון ${compactDate(r.last)}`
                  : 'אין קומיטים אחרונים'}
              </small>
            </label>
          ))}
        </fieldset>
      )}
      {commits.length > 0 && <RecentCommits commits={commits} />}
    </Card>
  );
}

function RecentCommits({ commits }: Pick<InitiativePageData, 'commits'>) {
  return (
    <>
      <h3>פעילות אחרונה במאגרים המקושרים</h3>
      <ul className="plain">
        {commits.map((c) => (
          <li key={`${c.repo}-${c.hash}`} className="commit">
            <code>{c.hash}</code> <bdi>{c.message}</bdi>
            <small className="muted">
              {' '}
              · <bdi>{c.repo}</bdi> · {c.authorName} · {compactDate(c.date)}
              {c.ticket && (
                <>
                  {' '}
                  · <TaskLink id={c.ticket} />
                </>
              )}
            </small>
          </li>
        ))}
      </ul>
    </>
  );
}

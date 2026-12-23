// GitLab connector (the organization's own server or gitlab.com, personal access token, read-only).
import { AppError, UpstreamError } from '@server/core/errors.ts';
import { orgFetch, serverAddress } from '@server/core/orgHttp.ts';
import { local, TICKET_RE } from './util.ts';

const SINCE_DAYS = 90;
const MAX_PAGES = 5; // 100 items per page
const MAX_DETAILS = 150; // per-commit requests (for the number of files)

export type GitlabConfig = { baseUrl: string; token: string; projects?: string };
type User = {
  username: string;
  name: string;
  email?: string;
  commit_email?: string;
  public_email?: string;
};
type Project = { id: number; path_with_namespace: string; last_activity_at: string };
type GitlabCommit = {
  id: string;
  message: string;
  authored_date: string;
  author_name: string;
  author_email: string;
  parent_ids?: string[];
  stats?: { additions: number; deletions: number };
};

/** A commit as the sources deliver it, before its author is matched to a person. */
export type SourceCommit = {
  sha: string;
  hash: string;
  repo: string;
  message: string;
  date: string;
  at: string;
  /** The account on the site, when it is known. */
  login: string | null;
  authorName: string;
  email: string | null;
  ticket: string | null;
  files: number;
  additions: number;
  deletions: number;
};
export type GitData = {
  me: { login: string; name: string };
  repos: string[];
  /** Repositories that could not be read, and why. */
  skipped: string[];
  commits: SourceCommit[];
};

function gitlabClient({ baseUrl, token }: GitlabConfig) {
  const base = serverAddress(baseUrl, 'GitLab');

  async function page<T>(path: string): Promise<{ data: T; next: string }> {
    const { status, headers, text } = await orgFetch(`${base}/api/v4${path}`, {
      headers: { Accept: 'application/json', 'PRIVATE-TOKEN': token.trim() },
    });
    if (status === 401)
      throw new UpstreamError('GitLab דחה את הטוקן – ייתכן שפג תוקפו. צרו חדש', status);
    if (status === 403 && /insufficient_scope/.test(text))
      throw new UpstreamError('לטוקן של GitLab חסרה ההרשאה read_api', status);
    if (status < 200 || status >= 300)
      throw new UpstreamError(`GitLab ${path.split('?')[0]} → HTTP ${status}`, status);
    try {
      return { data: JSON.parse(text), next: String(headers['x-next-page'] ?? '') };
    } catch (err) {
      throw new AppError('התשובה לא הגיעה מ-GitLab – בדקו את הכתובת', 502, { cause: err });
    }
  }

  async function all<T>(path: string): Promise<T[]> {
    const items: T[] = [];
    let next = '1';
    for (let count = 0; next && count < MAX_PAGES; count++) {
      const answer = await page<T[]>(
        `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${next}`
      );
      items.push(...answer.data);
      next = answer.next;
    }
    return items;
  }

  return { get: async <T>(path: string) => (await page<T>(path)).data, all };
}

type Client = ReturnType<typeof gitlabClient>;

// What was named in the connection: a project, or a group with everything under it.
async function namedProjects({ get, all }: Client, path: string): Promise<Project[]> {
  const id = encodeURIComponent(path);
  try {
    return [await get<Project>(`/projects/${id}`)];
  } catch (err) {
    if (err.upstreamStatus !== 404) throw err;
  }
  return all<Project>(`/groups/${id}/projects?include_subgroups=true&archived=false`).catch(
    (err) => {
      if (err.upstreamStatus !== 404) throw err;
      throw new AppError(`לא נמצא ב-GitLab פרויקט או קבוצה בשם ${path}, או שאין לכם גישה`);
    }
  );
}

/** The repositories active in the last 90 days, and their commits. */
export async function fetchGitlab(cfg: GitlabConfig): Promise<GitData> {
  const client = gitlabClient(cfg);
  const me = await client.get<User>('/user');
  const myEmails = [me.email, me.commit_email, me.public_email]
    .filter(Boolean)
    .map((email) => email.toLowerCase());
  const since = new Date(Date.now() - SINCE_DAYS * 86400000).toISOString();

  const named = (cfg.projects ?? '')
    .split(',')
    .map((path) => path.trim().replace(/^\/+|\/+$/g, ''))
    .filter(Boolean);
  const found: Project[] = [];
  for (const path of named) found.push(...(await namedProjects(client, path)));
  if (!named.length)
    found.push(
      ...(await client.all<Project>(
        '/projects?membership=true&archived=false&simple=true&order_by=last_activity_at'
      ))
    );
  const projects = [...new Map(found.map((project) => [project.id, project])).values()].filter(
    (project) => project.last_activity_at >= since
  );

  const commits: (SourceCommit & { projectId: number })[] = [];
  const skipped: string[] = [];
  for (const { id, path_with_namespace: repo } of projects) {
    let list: GitlabCommit[];
    try {
      list = await client.all(
        `/projects/${id}/repository/commits?with_stats=true&since=${encodeURIComponent(since)}`
      );
    } catch (err) {
      if (!err.upstreamStatus || err.upstreamStatus === 401) throw err;
      if (err.upstreamStatus !== 404) skipped.push(`${repo} (${err.upstreamStatus})`); // 404 = empty repository
      continue;
    }
    for (const commit of list) {
      if ((commit.parent_ids?.length ?? 0) > 1) continue; // merge commits
      const email = commit.author_email?.toLowerCase() || null;
      commits.push({
        projectId: id,
        sha: commit.id,
        hash: commit.id.slice(0, 7),
        repo,
        message: commit.message.split('\n')[0],
        date: local(commit.authored_date).date,
        at: new Date(commit.authored_date).toISOString(),
        // GitLab does not tell the account behind a commit, only the address it was made with.
        login: email && myEmails.includes(email) ? me.username : null,
        authorName: commit.author_name,
        email,
        ticket: commit.message.match(TICKET_RE)?.[0] ?? null,
        files: 0,
        additions: commit.stats?.additions ?? 0,
        deletions: commit.stats?.deletions ?? 0,
      });
    }
  }

  commits.sort((a, b) => b.at.localeCompare(a.at));
  for (const commit of commits.slice(0, MAX_DETAILS)) {
    const files = await client.all(
      `/projects/${commit.projectId}/repository/commits/${commit.sha}/diff`
    );
    commit.files = files.length;
  }

  return {
    me: { login: me.username, name: me.name || me.username },
    repos: projects.map((project) => project.path_with_namespace),
    skipped,
    commits: commits.map(({ projectId, ...commit }) => commit),
  };
}

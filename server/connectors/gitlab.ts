// GitLab connector (personal access token, read-only). Reads the user's projects and their recent
// commits in the same shape as the GitHub connector, so both feed the same "git" data in the app.
// Works against a self-hosted GitLab in a closed network (base URL + optional CA file).
import { getJson, local } from './util.ts';
import { AppError } from '@server/core/errors.ts';

const SINCE_DAYS = 90;
const MAX_PROJECTS = 50;
const MAX_DETAILS = 150; // per-commit requests (for lines changed)
const TICKET_RE = /\b[A-Z][A-Z0-9]+-\d+\b/;

export async function fetchGitlab(cfg) {
  const base = (cfg.baseUrl?.trim() || 'https://gitlab.com').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base))
    throw new AppError('כתובת ה-GitLab חייבת להתחיל ב-https:// (או http:// ברשת פנימית)');
  const api = `${base}/api/v4`;
  const get = (path) =>
    getJson(`${api}${path}`, { 'PRIVATE-TOKEN': cfg.token.trim() }, cfg.caCertPath || null);

  const me = await get('/user').catch((err) => {
    if (err.upstreamStatus === 401) throw new AppError('GitLab דחה את הטוקן – בדקו אותו');
    throw err;
  });

  const since = new Date(Date.now() - SINCE_DAYS * 86400000).toISOString();
  const only = (cfg.repos ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const all = (
    await get(
      `/projects?membership=true&order_by=last_activity_at&per_page=100&last_activity_after=${since}`
    )
  ).filter((p) => !only.length || only.includes(p.path_with_namespace.toLowerCase()));
  const projects = all.slice(0, MAX_PROJECTS);

  const commits = [];
  const skipped = [];
  for (const project of projects) {
    let list;
    try {
      list = await get(
        `/projects/${project.id}/repository/commits?since=${since}&per_page=100&with_stats=true`
      );
    } catch (err) {
      skipped.push(`${project.path_with_namespace} (${err.upstreamStatus ?? err.message})`);
      continue;
    }
    for (const c of list) {
      if ((c.parent_ids?.length ?? 0) > 1) continue; // merge commits
      commits.push({
        sha: c.id,
        hash: c.short_id ?? c.id.slice(0, 8),
        repo: project.path_with_namespace,
        message: (c.title ?? c.message ?? '').split('\n')[0],
        date: local(c.committed_date ?? c.created_at).date,
        at: c.committed_date ?? c.created_at,
        login: null,
        authorName: c.author_name,
        email: c.author_email,
        ticket: (c.title ?? c.message ?? '').match(TICKET_RE)?.[0] ?? null,
        files: 0,
        additions: c.stats?.additions ?? 0,
        deletions: c.stats?.deletions ?? 0,
      });
    }
  }

  commits.sort((a, b) => b.at.localeCompare(a.at));
  // with_stats already gives lines changed; fetch the file count for the most recent commits only.
  const projectId = new Map(projects.map((p) => [p.path_with_namespace, p.id]));
  for (const c of commits.slice(0, MAX_DETAILS)) {
    try {
      const diff = await get(
        `/projects/${projectId.get(c.repo)}/repository/commits/${c.sha}/diff?per_page=100`
      );
      c.files = Array.isArray(diff) ? diff.length : 0;
    } catch {
      /* leave files at 0 */
    }
  }

  return {
    me: { login: me.username, name: me.name ?? me.username },
    repos: projects.map((p) => p.path_with_namespace),
    skipped,
    commits,
  };
}

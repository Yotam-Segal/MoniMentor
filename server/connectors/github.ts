// GitHub connector (personal access token, read-only).
import { getJson, local } from './util.ts';

const SINCE_DAYS = 90;
const MAX_PAGES = 5; // 100 items per page
const MAX_DETAILS = 150; // per-commit requests (for files / lines changed)
const TICKET_RE = /\b[A-Z][A-Z0-9]+-\d+\b/;

export async function fetchGithub(cfg) {
  // A GitHub Enterprise Server base URL (closed network) may be given per connection; else the public API.
  const base = (cfg.apiUrl || process.env.GITHUB_API_URL || 'https://api.github.com').replace(
    /\/+$/,
    ''
  );
  const get = (path) =>
    getJson(
      `${base}${path}`,
      {
        Authorization: `Bearer ${cfg.token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'MoniMentor',
      },
      cfg.caCertPath || null
    );
  const all = async (path) => {
    const out = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const items = await get(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      out.push(...items);
      if (items.length < 100) break;
    }
    return out;
  };

  const me = await get('/user');
  const since = new Date(Date.now() - SINCE_DAYS * 86400000).toISOString();
  const only = (cfg.repos ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const repos = (
    await all('/user/repos?sort=pushed&affiliation=owner,collaborator,organization_member')
  ).filter(
    (r) => r.pushed_at >= since && (!only.length || only.includes(r.full_name.toLowerCase()))
  );

  const commits = [];
  const skipped = [];
  for (const repo of repos) {
    let list;
    try {
      list = await all(`/repos/${repo.full_name}/commits?since=${since}`);
    } catch (err) {
      if (err.upstreamStatus !== 409)
        skipped.push(`${repo.full_name} (${err.upstreamStatus ?? err.message})`); // 409 = empty repository
      continue;
    }
    for (const c of list) {
      if ((c.parents?.length ?? 0) > 1) continue; // merge commits
      commits.push({
        sha: c.sha,
        hash: c.sha.slice(0, 7),
        repo: repo.full_name,
        message: c.commit.message.split('\n')[0],
        date: local(c.commit.author.date).date,
        at: c.commit.author.date,
        login: c.author?.login ?? null,
        authorName: c.commit.author.name,
        email: c.commit.author.email,
        ticket: c.commit.message.match(TICKET_RE)?.[0] ?? null,
        files: 0,
        additions: 0,
        deletions: 0,
      });
    }
  }

  commits.sort((a, b) => b.at.localeCompare(a.at));
  for (const c of commits.slice(0, MAX_DETAILS)) {
    const detail = await get(`/repos/${c.repo}/commits/${c.sha}`);
    c.files = detail.files?.length ?? 0;
    c.additions = detail.stats?.additions ?? 0;
    c.deletions = detail.stats?.deletions ?? 0;
  }

  return {
    me: { login: me.login, name: me.name ?? me.login },
    repos: repos.map((r) => r.full_name),
    skipped,
    commits,
  };
}

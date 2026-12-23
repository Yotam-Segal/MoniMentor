// One "git" source the user connects to either GitLab (default) or GitHub, chosen by `kind`.
// Both produce the same shape ({ me, repos, skipped, commits }), which feeds the app's git data.
import { fetchGithub } from './github.ts';
import { fetchGitlab } from './gitlab.ts';

export function fetchGit(cfg) {
  if (cfg.kind === 'github') {
    // GitHub reads the API URL from `apiUrl`; here the one address field is `baseUrl`.
    return fetchGithub({
      token: cfg.token,
      repos: cfg.repos,
      apiUrl: cfg.baseUrl,
      caCertPath: cfg.caCertPath,
    });
  }
  return fetchGitlab(cfg);
}

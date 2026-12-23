// Projects as the user sees them ("פרויקטים"): each one ties together sprints, content worlds and Git repositories.
// In the code they are "initiatives", because `projects` already names the Jira projects that the UI calls sprints.
import { randomUUID } from 'node:crypto';
import { MODE, git, projects, name as personName, usage, REPORT_DATE } from '@server/core/data.ts';
import { need } from '@server/core/errors.ts';
import { projectDetail } from '@server/projects/projects.ts';
import { usageSummary } from '@server/projects/usage.ts';
import { listWorlds } from '@server/worlds/worlds.ts';
import type { Initiative, InitiativePageData, RepoSummary } from '@shared/types.ts';
import { loadInitiatives as load, saveInitiatives as save, linksOf as links } from './store.ts';

const find = (list, id) => {
  const item = list.find((x) => x.id === id);
  need(item, 'הפרויקט לא נמצא', 404);
  return item;
};

const commitsOf = (repo) => git.commits.filter((c) => c.repo === repo);

// Every repository the Git sources know, also one without recent commits.
function repoNames() {
  return [
    ...new Set([...(git.repos ?? []), ...git.commits.map((c) => c.repo).filter(Boolean)]),
  ].sort();
}

const repoView = (repo: string): RepoSummary => {
  const commits = commitsOf(repo);
  return {
    name: repo,
    commits: commits.length,
    last:
      commits
        .map((c) => c.date)
        .sort()
        .at(-1) ?? null,
  };
};

const siteView = ({ id, name }: { id: string; name: string }) => {
  const from = new Date(Date.parse(`${REPORT_DATE}T12:00:00Z`) - 29 * 86400000)
    .toISOString()
    .slice(0, 10);
  const visits = usage.visits
    .filter((row) => row.site === id && row.date >= from)
    .reduce((total, row) => total + row.visits, 0);
  return { id, name, visits };
};

function view(item, worlds = listWorlds()): Initiative {
  const { sprints, repos, sites } = links(item);
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    sprints: projects
      .filter((p) => sprints.includes(p.id))
      .map((p) => ({ id: p.id, name: p.name })),
    worlds: worlds
      .filter((w) => item.worlds.includes(w.id))
      .map((w) => ({ id: w.id, name: w.name })),
    // A linked repository stays listed when the source no longer reports it, so that it can still be unlinked.
    repos,
    sites,
  };
}

export function listInitiatives({ sprint, world }: { sprint?: string; world?: string } = {}) {
  const worlds = listWorlds();
  return load()
    .map((x) => view(x, worlds))
    .filter(
      (x) =>
        (!sprint || x.sprints.some((s) => s.id === sprint)) &&
        (!world || x.worlds.some((w) => w.id === world))
    );
}

export function initiativePage(id: string): InitiativePageData {
  const initiative = view(find(load(), id));
  return {
    initiative,
    allSprints: projects.map((p) => {
      const { name, health, progress, donePoints, totalPoints } = projectDetail(p.id);
      return { id: p.id, name, health, progress, donePoints, totalPoints };
    }),
    allWorlds: listWorlds().map((w) => ({ id: w.id, name: w.name, files: w.files.length })),
    allRepos: [...new Set([...repoNames(), ...initiative.repos])].map(repoView),
    allSites: usage.sites.map(siteView),
    usage: usageSummary(initiative.sites.filter((id) => usage.sites.some((s) => s.id === id))),
    commits: git.commits
      .filter((c) => initiative.repos.includes(c.repo))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12)
      .map(({ hash, repo, message, date, author, ticket }) => ({
        hash,
        repo,
        message,
        date,
        ticket,
        authorName: personName(author),
      })),
  };
}

function cleanName(list, value, except?: string) {
  const name = typeof value === 'string' ? value.trim() : '';
  need(name && name.length <= 80, 'שם הפרויקט: עד 80 תווים');
  need(!list.some((x) => x.id !== except && x.name === name), 'כבר יש פרויקט בשם הזה');
  return name;
}

export function createInitiative(input) {
  const list = load();
  const item = {
    id: `i-${randomUUID().slice(0, 8)}`,
    name: cleanName(list, input.name),
    description: '',
    worlds: [],
    links: {},
  };
  save([...list, item]);
  return initiativePage(item.id);
}

const chosen = (value, allowed, message) => {
  need(Array.isArray(value) && value.every((v) => allowed.includes(v)), message);
  return [...new Set(value)];
};

// Only the fields that are sent change.
export function updateInitiative(id, input) {
  const list = load();
  const item = find(list, id);
  const current = links(item);
  if (input.name !== undefined) item.name = cleanName(list, input.name, id);
  if (input.description !== undefined) {
    need(
      typeof input.description === 'string' && input.description.length <= 5000,
      'תיאור: עד 5,000 תווים'
    );
    item.description = input.description.trim();
  }
  if (input.worlds !== undefined)
    item.worlds = chosen(
      input.worlds,
      listWorlds().map((w) => w.id),
      'עולם התוכן לא נמצא'
    );
  if (input.sprints !== undefined) {
    const known = projects.map((p) => p.id);
    // Sprints of another Jira that is saved but not in use are not on screen, and stay linked.
    const hidden = current.sprints.filter((sprint) => !known.includes(sprint));
    current.sprints = [
      ...new Set([...hidden, ...chosen(input.sprints, [...known, ...hidden], 'ספרינט לא נמצא')]),
    ];
  }
  if (input.repos !== undefined)
    current.repos = chosen(input.repos, [...repoNames(), ...current.repos], 'מאגר ה-Git לא נמצא');
  if (input.sites !== undefined)
    current.sites = chosen(
      input.sites,
      [...usage.sites.map((s) => s.id), ...current.sites],
      'אתר ה-Matomo לא נמצא'
    );
  item.links = { ...item.links, [MODE]: current };
  save(list);
  return initiativePage(id);
}

export function deleteInitiative(id) {
  const list = load();
  const item = find(list, id);
  save(list.filter((x) => x !== item));
  return { ok: true };
}

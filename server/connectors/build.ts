// Turns the raw synced data of the three sources into the same shapes the mock data uses.
import { shiftDays } from './util.ts';
import type { Dataset, Person } from '@shared/types.ts';

export const UNASSIGNED = 'unassigned';
/** The id a source's account gets in the app. */
export const safeId = (s: unknown): string => String(s).replace(/[^A-Za-z0-9_-]/g, '-');
const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
const person = (id, fullName, role, managerId): Person => ({
  id,
  fullName,
  role,
  managerId,
  city: '',
  training: '',
  skills: [],
  photo: null,
});

// GitHub and GitLab produce the same shape; a connection to either (or both) feeds one "git" source.
function mergeGit(github, gitlab) {
  if (!github && !gitlab) return null;
  return {
    me: github?.me ?? gitlab?.me ?? null,
    repos: [...(github?.repos ?? []), ...(gitlab?.repos ?? [])],
    commits: [...(github?.commits ?? []), ...(gitlab?.commits ?? [])],
  };
}

export function buildDataset(
  { jira, github, gitlab, calendar, microsoft, emails = {} },
  today: string
): Dataset {
  const git = mergeGit(github, gitlab);
  const meId = jira ? safeId(jira.me) : git?.me ? safeId(`gh-${git.me.login}`) : 'me';
  const meName = jira?.people.find((p) => p.accountId === jira.me)?.name ?? git?.me?.name ?? 'אני';
  // The sources know nothing about reporting lines: everyone starts directly under me (editable in the org screen).
  const team = [person(meId, meName, 'המשתמש הנוכחי', null)];
  const add = (id, fullName, role) => {
    if (!team.some((p) => p.id === id)) team.push(person(id, fullName, role, meId));
    return id;
  };

  const byEmail = new Map();
  const byName = new Map([[norm(meName), meId]]);
  for (const p of jira?.people ?? []) {
    const id = safeId(p.accountId);
    add(id, p.name, 'חבר צוות');
    if (p.email) {
      byEmail.set(p.email.toLowerCase(), id);
      team.find((x) => x.id === id).email = p.email.toLowerCase();
    }
    byName.set(norm(p.name), id);
  }

  // Match a commit author to a Jira person by account, e-mail or name; otherwise it is a new person.
  const authorId = (c) => {
    if (git?.me?.login && c.login && c.login === git.me.login) return meId;
    const known =
      byEmail.get(c.email?.toLowerCase()) ??
      byName.get(norm(c.authorName)) ??
      byName.get(norm(c.login));
    const id =
      known ?? add(safeId(`gh-${c.login ?? c.authorName}`), c.authorName || c.login, 'מפתח (Git)');
    const member = team.find((p) => p.id === id);
    if (c.email && !/noreply/i.test(c.email)) member.email ??= c.email.toLowerCase();
    return id;
  };
  const commits = (git?.commits ?? [])
    .filter((c) => !/\[bot\]$/.test(c.login ?? c.authorName ?? ''))
    .map((c) => ({
      hash: c.hash,
      repo: c.repo,
      author: authorId(c),
      date: c.date,
      message: c.message,
      files: c.files,
      additions: c.additions,
      deletions: c.deletions,
      ticket: c.ticket,
    }));

  const tickets = (jira?.tickets ?? []).map((t) => ({
    ...t,
    assignee: t.assignee ? safeId(t.assignee) : UNASSIGNED,
  }));
  const projects = (jira?.projects ?? []).map((p) => ({
    ...p,
    ownerId: p.ownerId ? safeId(p.ownerId) : UNASSIGNED,
  }));
  if (
    tickets.some((t) => t.assignee === UNASSIGNED) ||
    projects.some((p) => p.ownerId === UNASSIGNED)
  ) {
    team.push(person(UNASSIGNED, 'לא משויך', '—', null));
  }

  const events = matchCalendars({ team, meId, add, byName, microsoft, calendar, emails });

  return {
    ME_ID: meId,
    team,
    jira: { sprints: oneActiveSprint(jira?.sprints ?? [], tickets, today), tickets },
    git: { commits, repos: git?.repos ?? [] },
    projects,
    calendar: events.list,
    calendarIds: events.ids,
    recurring: [],
  };
}

// Who has a calendar I may see: me (Graph, or else the ICS link) and whoever shared theirs with me.
// People are matched to calendars by e-mail; an address typed in the app wins over the sources.
function matchCalendars({ team, meId, add, byName, microsoft, calendar, emails }) {
  for (const p of team) if (emails[p.id]) p.email = emails[p.id];
  if (microsoft?.account) team[0].email ??= microsoft.account;

  // A shared calendar whose owner is not known from Jira / GitHub still gets a person, so it can be viewed.
  for (const c of microsoft?.calendars ?? []) {
    if (c.error || team.some((p) => p.email === c.email)) continue;
    const namesake = team.find((p) => p.id === byName.get(norm(c.owner)) && !p.email);
    if (namesake) namesake.email = c.email;
    else {
      const id = add(safeId(`ms-${c.email}`), c.owner, 'יומן משותף');
      team.find((p) => p.id === id).email = c.email;
    }
  }

  const list = [];
  const ids = new Set<string>();
  const give = (id, events) => {
    ids.add(id);
    list.push(...events.map((e) => ({ ...e, people: [id] })));
  };
  const own = microsoft?.own ?? calendar?.events;
  if (own) give(meId, own);
  for (const p of team) {
    const shared = p.id !== meId && p.email && microsoft?.byEmail[p.email];
    if (shared) give(p.id, shared);
  }
  return { list, ids };
}

// The app works with exactly one active sprint. Real Jira may have none (Kanban) or several (one per board),
// so they are folded into one; its tickets are renamed to match. Mutates `tickets`.
function oneActiveSprint(sprints, tickets, today) {
  const active = sprints.filter((s) => s.state === 'active');
  const names = new Set(active.map((s) => s.name));
  const name =
    active.length === 1 ? active[0].name : active.length ? 'איטרציות פעילות' : 'עבודה שוטפת';
  const ends = active
    .map((s) => s.end)
    .filter(Boolean)
    .sort();
  const starts = active
    .map((s) => s.start)
    .filter(Boolean)
    .sort();
  const fallbackEnd = shiftDays(today, 13);
  const end = ends.length ? (ends.at(-1) < today ? today : ends.at(-1)) : fallbackEnd;

  for (const t of tickets) {
    // Without any sprint, all open work is current; next to real sprints, only work already under way is.
    const open = t.status !== 'Done';
    if (names.has(t.sprint) || (open && (!active.length || t.status !== 'To Do'))) t.sprint = name;
    t.sprint ??= 'Backlog';
  }
  return [
    ...sprints.filter((s) => s.state !== 'active'),
    { name, start: starts[0] ?? today, end, state: 'active' },
  ];
}

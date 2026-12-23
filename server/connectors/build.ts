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

// GitLab and GitHub produce the same shape; a connection to either feeds the one "git" source.
export function buildDataset({ jira, git, emails = {} }, today: string): Dataset {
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

  // E-mail addresses typed in the app, kept on the team records.
  for (const p of team) if (emails[p.id]) p.email = emails[p.id];

  return {
    ME_ID: meId,
    team,
    jira: { sprints: oneActiveSprint(jira?.sprints ?? [], tickets, today), tickets },
    git: { commits, repos: git?.repos ?? [] },
    projects,
    // Live calendar events come from no connected source now (Exchange only reads mail counts).
    calendar: [],
    calendarIds: new Set<string>(),
    recurring: [],
  };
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

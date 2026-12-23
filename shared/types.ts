// The shapes of Bina's data, shared by the server (which builds them) and the client (which shows them).
// A change here is checked on both sides by `npm run typecheck`.

// ---------- Small vocabularies ----------

export type DataMode = 'mock' | 'live';
export type TaskStatus = 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Done';
// Jira may define its own issue types; the three known ones still get autocompletion.
export type TaskType = 'Story' | 'Task' | 'Bug' | (string & {});
export type SprintState = 'planned' | 'active' | 'completed';
export type EventType = 'meeting' | 'oneonone' | 'review' | (string & {});
export type Health = 'on_track' | 'watch' | 'at_risk';

/** A calendar day, `YYYY-MM-DD`. */
export type ISODate = string;
/** A time of day, `HH:MM`. */
export type ClockTime = string;

// ---------- The dataset (mock JSON files, or built from Jira / GitHub / GitLab / Outlook) ----------

export interface Person {
  id: string;
  fullName: string;
  role: string;
  /** `null` only for the signed-in manager, the root of the org. */
  managerId: string | null;
  city: string;
  training: string;
  skills: string[];
  photo: string | null;
  email?: string;
  /** Name of the team this person leads, when set in the org screen. */
  teamName?: string | null;
}

/** The public part of a person that the API sends next to other data. */
export type PersonRef = Pick<Person, 'id' | 'fullName' | 'role' | 'photo'>;

export interface Ticket {
  key: string;
  title: string;
  description: string;
  /** A person id. */
  assignee: string;
  type: TaskType;
  status: TaskStatus;
  points: number;
  sprint: string;
  created: ISODate;
  resolved?: ISODate | null;
  due?: ISODate;
  /** The id of the project (sprint screen) it belongs to. */
  project?: string;
  note?: string;
  deleted?: boolean;
}

export interface Sprint {
  name: string;
  start: ISODate;
  end: ISODate;
  state: SprintState;
}

export interface Commit {
  hash: string;
  repo: string;
  /** A person id. */
  author: string;
  date: ISODate;
  message: string;
  files: number;
  additions: number;
  deletions: number;
  ticket: string;
}

export interface CalendarEvent {
  id: string;
  date: ISODate;
  start: ClockTime;
  end: ClockTime;
  title: string;
  type: EventType;
  /** Person ids. */
  people: string[];
  description?: string;
  /** Everyone invited, as Outlook names them; only for my own real meetings. */
  invited?: { name: string; email: string }[];
  edited?: boolean;
  created?: boolean;
  deleted?: boolean;
}

export interface RecurringMeeting extends Omit<
  CalendarEvent,
  'id' | 'date' | 'edited' | 'created' | 'deleted'
> {
  id: string;
  /** 0 = Sunday … 6 = Saturday. */
  days: number[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  start: ISODate;
  target: ISODate;
  phase: string;
  /** Created in the UI on top of the mock data. */
  created?: boolean;
}

export interface Dataset {
  ME_ID: string;
  team: Person[];
  jira: { project?: string; sprints: Sprint[]; tickets: Ticket[] };
  git: { repos: string[]; commits: Commit[] };
  calendar: CalendarEvent[];
  projects: Project[];
  recurring: RecurringMeeting[];
  /** Who has a calendar I may see; `null` (mock mode) means everyone. */
  calendarIds?: Set<string> | null;
}

/** What was added or changed in the UI on top of the mock data. */
export interface WorkEdits {
  projects: Project[];
  tickets: Ticket[];
  edits: Record<string, Ticket>;
}

// ---------- API responses ----------

export interface ApiError {
  error: string;
}

export interface ProjectSummary extends Project {
  owner: PersonRef;
  members: PersonRef[];
  ticketCount: number;
  totalPoints: number;
  donePoints: number;
  /** Percent of points done. */
  progress: number;
  /** Percent of the time span already passed. */
  expectedProgress: number;
  daysLeft: number;
  health: Health;
  healthText: string;
}

export interface BurnupPoint {
  date: ISODate;
  scope: number;
  done: number;
}

export interface Risk {
  key: string;
  text: string;
  assignee?: string;
  assigneeId: string;
}

export interface ProjectDetail extends ProjectSummary {
  today: ISODate;
  byStatus: { status: TaskStatus; tickets: number; points: number }[];
  people: (PersonRef & { tickets: number; donePoints: number; openPoints: number })[];
  burnup: BurnupPoint[];
  risks: Risk[];
  tickets: (Ticket & { assigneeName?: string })[];
  commits: (Commit & { authorName?: string })[];
}

export interface TaskDetail extends Omit<Ticket, 'assignee' | 'project' | 'sprint'> {
  assignee: PersonRef | undefined;
  project: Pick<Project, 'id' | 'name'> | null;
  /** The full sprint, or only its name when Jira no longer lists it. */
  sprint: Partial<Sprint> & Pick<Sprint, 'name'>;
  overdue: boolean;
  commits: (Commit & { authorName?: string })[];
  changes: { files: number; additions: number; deletions: number };
  meetings: (Omit<CalendarEvent, 'people'> & { people: (string | undefined)[] })[];
  history: { date: ISODate; text: string }[];
  related: { key: string; title: string; status: TaskStatus; assigneeName?: string }[];
}

// ---------- People: org chart, person page, schedule ----------

/** The public part of a person in the org chart and the person page. */
export type PublicPerson = Pick<Person, 'id' | 'fullName' | 'role' | 'city' | 'photo' | 'teamName'>;

/** A node of the org chart: a person and, recursively, who reports to them. */
export interface OrgNode extends PublicPerson {
  reports: OrgNode[];
}

export type Severity = 'high' | 'medium' | 'low';

/** One line of "needs attention now". `ticket` is set when it is about a task. */
export interface AttentionItem {
  severity: Severity;
  personId: string;
  ticket?: string;
  text: string;
}

/** Why a person's calendar can or cannot be shown. */
export interface CalendarAccess {
  status: 'ok' | 'not-connected' | 'no-access' | 'no-email';
  email?: string | null;
  isMe?: boolean;
  known?: { owner: string; email: string }[];
}

/** A meeting as a person sees it: `with` are the names of the others in it. */
export type PersonEvent = CalendarEvent & { with: string[] };

/** GET /api/person/:id — the person page, and the home page for the signed-in manager. */
export interface PersonView extends PublicPerson {
  training: string;
  skills: string[];
  isMe: boolean;
  manager: PublicPerson | null;
  reports: PublicPerson[];
  /** Whether the manager's own Outlook calendar is shown instead of the mock one. */
  calendar: { canUseOwn: boolean; own: boolean; syncedAt: string | null };
  access: CalendarAccess;
  orgSize: number;
  stats: {
    openTickets: number;
    openPoints: number;
    closedThisWeek: number;
    commitsThisWeek: number;
  };
  attention: AttentionItem[];
  events: PersonEvent[];
  openTickets: Ticket[];
  recentCommits: Commit[];
}

export interface ScheduleEvent extends PersonEvent {
  attendees: { id: string; fullName: string }[];
}

export interface ScheduleDay {
  date: ISODate;
  events: ScheduleEvent[];
  busyHours: number;
  freeHours: number;
  freeSlots: { start: ClockTime; end: ClockTime }[];
}

/** An open task of the current iteration, and the free hours left until its deadline. */
export interface CapacityTask {
  key: string;
  title: string;
  status: TaskStatus;
  points: number;
  due: ISODate | null;
  freeUntilDue: number;
  overdue: boolean;
}

/** The free time left in the iteration, against the open work that has to fit into it. */
export interface Capacity {
  sprint: string;
  until: ISODate;
  workdays: number;
  freeHours: number;
  openPoints: number;
  tasks: CapacityTask[];
}

/** A report's line in the team capacity table; `noAccess` when their calendar is not shared. */
export type TeamCapacity =
  | { id: string; fullName: string; noAccess: true }
  | { id: string; fullName: string; weekFree: number; sprintFree: number; openPoints: number };

/** GET /api/person/:id/schedule — a week of meetings and the capacity of the iteration. */
export interface ScheduleView {
  source: string;
  access: CalendarAccess;
  person: PersonRef;
  today: ISODate;
  workday: { start: ClockTime; end: ClockTime; hours: number };
  week: { from: ISODate; to: ISODate; previous: ISODate; next: ISODate };
  days: ScheduleDay[];
  /** Mock meetings can be added, changed and deleted. */
  editable: boolean;
  invitees: { id: string; fullName: string }[];
  weekFree: number | null;
  weekBusy: number;
  /** `null` with the real calendar: the iteration's tasks are mock data. */
  capacity: Capacity | null;
  team: TeamCapacity[];
}

// ---------- Projects (initiatives) and content worlds ----------

/** Something linked by id, shown by its name. */
export interface NamedRef {
  id: string;
  name: string;
}

/** A user project ("פרויקט"): ties sprints, content worlds and Git repositories together. */
export interface Initiative extends NamedRef {
  description: string;
  sprints: NamedRef[];
  worlds: NamedRef[];
  /** Repository names. */
  repos: string[];
  /** Matomo site ids. */
  sites: string[];
}

export interface RepoSummary {
  name: string;
  commits: number;
  last: ISODate | null;
}

/** GET /api/initiatives/:id — the project and everything it could be linked to. */
export interface InitiativePageData {
  initiative: Initiative;
  allSprints: (NamedRef &
    Pick<ProjectSummary, 'health' | 'progress' | 'donePoints' | 'totalPoints'>)[];
  allWorlds: (NamedRef & { files: number })[];
  allRepos: RepoSummary[];
  /** The Matomo sites, with their visits in the last 30 days. */
  allSites: (NamedRef & { visits: number })[];
  /** This week's usage of the linked Matomo sites; null when none is linked. */
  usage: UsageSummary | null;
  /** The latest commits of the linked repositories. */
  commits: (Pick<Commit, 'hash' | 'repo' | 'message' | 'date' | 'ticket'> & {
    authorName: string;
  })[];
}

export interface WorldFile {
  id: string;
  name: string;
  /** Bytes. */
  size: number;
  /** Characters of text read from it. */
  chars: number;
  /** ISO timestamp. */
  addedAt: string;
  /** Only part of its text was kept. */
  cut?: boolean;
}

/** A content world: domain knowledge, as a description and files, that the agents of its sprints read. */
export interface World extends NamedRef {
  description: string;
  /** Sprints linked to it directly. */
  projects: NamedRef[];
  files: WorldFile[];
}

/** GET /api/worlds/:id */
export interface WorldPageData {
  world: World;
  allProjects: NamedRef[];
  /** More text than an agent reads in one request. */
  tooLong: boolean;
}

// ---------- Agents: documents, schedules, feedback, the idea wizard ----------

/** A team a document can be written for: a manager and everyone below them. */
export interface TeamOption {
  id: string;
  name: string;
  size: number;
}

/** A task as the documents brief it: names instead of ids. */
export interface TaskBrief {
  key: string;
  title: string;
  assignee: string;
  status: TaskStatus;
  points: number;
  due: ISODate | null;
  note: string | null;
}

/** GET /api/daily/:teamId/stats — what the daily is written from. The charts read the rest. */
export interface DailyStats {
  team: string;
  manager: string;
  date: ISODate;
  sprint: { name: string; end: ISODate; workdaysLeft: number };
  /** The team's open tasks in the iteration, most urgent first. */
  prioritized: PrioritizedTask[];
  /** Each sprint's pace against its target. */
  projects: SprintPace[];
  [more: string]: unknown;
}

/** An open task with why it needs attention now; a higher score is more urgent. */
export interface PrioritizedTask {
  key: string;
  title: string;
  assignee: string;
  assigneeId: string;
  status: TaskStatus;
  points: number;
  project: string | null;
  projectId: string | null;
  overdue: boolean;
  score: number;
  reasons: string[];
}

/** A sprint's pace: the points per workday it needs, against what it did lately. */
export interface SprintPace {
  id: string;
  name: string;
  target: ISODate;
  workdaysLeft: number;
  remainingPoints: number;
  requiredPerWorkday: number;
  recentPerWorkday: number;
  onPace: boolean;
  health: Health;
  healthText: string;
}

/** POST /api/daily, /api/weekly, /api/digest — a document and the numbers it was written from. */
export interface AgentDoc<Stats> {
  stats: Stats;
  markdown: string;
  generatedAt: string;
}

export interface WeekMeeting {
  start: ClockTime;
  end: ClockTime;
  title: string;
  attendees: string[];
}

/** GET /api/weekly/:teamId/stats — the coming work week of a team. */
export interface WeeklyStats {
  team: string;
  week: { from: ISODate; to: ISODate };
  asOf: ISODate;
  assumptions: { workday: string; hoursPerPoint: number; calendar?: string };
  sprint: { name: string; end: ISODate };
  days: { date: ISODate; freeHours: number; meetings: WeekMeeting[]; due: TaskBrief[] }[];
  people: {
    id: string;
    name: string;
    role: string;
    freeHours: number;
    neededHours: number;
    noCalendar: boolean;
    /** Percent of the free time; null without a calendar. */
    load: number | null;
  }[];
  carriedOver: TaskBrief[];
  openTasks: TaskBrief[];
  projects: (NamedRef & {
    target: ISODate;
    progress: number;
    expectedProgress: number | null;
    /** The health as a sentence. */
    health: string;
  })[];
}

/** The numbers of the management summary. */
export interface DigestStats {
  week: { from: ISODate; to: ISODate };
  sprint: string;
  sprintTotalPoints: number;
  pointsByStatus: Partial<Record<TaskStatus, number>>;
  blocked: { key: string; title: string; note?: string }[];
  weekCommitCount: number;
  people: unknown[];
}

// ── Preparing for a meeting ──

/** What the user wrote down after a meeting. Its details are kept, so it outlives the calendar entry. */
export interface MeetingNote {
  meetingId: string;
  title: string;
  date: ISODate;
  /** Ids of the others who were in it. */
  people: string[];
  text: string;
  updatedAt: string;
}

/** The last briefing written for a meeting. */
export interface MeetingBriefing {
  markdown: string;
  /** What the user said they want to get out of the meeting. */
  focus: string;
  generatedAt: string;
}

/** A task the agent found in a meeting's summary. It becomes a real one only when the user approves it. */
export interface MeetingFollowUp {
  id: string;
  title: string;
  description: string;
  /** Empty when the summary does not tell, for the user to choose. */
  projectId: string;
  /** A person's id; empty when nobody took it on. */
  assignee: string;
  /** Empty when no date was agreed. */
  due: ISODate | '';
  /** The words of the summary it comes from. */
  quote: string;
  /** An open task that seems to cover it already. */
  existingKey: string | null;
  state: 'pending' | 'created' | 'dismissed';
  /** The task that was created. */
  key: string | null;
}

/** What the user approves: the task's fields, after any correction. */
export interface FollowUpInput extends Pick<
  MeetingFollowUp,
  'title' | 'description' | 'projectId' | 'assignee' | 'due'
> {
  /** Only where `needsPoints`. */
  points?: number;
}

/** What a task from a summary can be given. */
export interface FollowUpOptions {
  /** False on real data without Jira: there is nowhere to create a task. */
  canCreate: boolean;
  /** Mock tasks must have an assignee and points; in Jira both may be left out. */
  needsPoints: boolean;
  projects: NamedRef[];
  people: Pick<Person, 'id' | 'fullName'>[];
}

/** One of my meetings in the list to choose from. */
export interface MeetingListItem {
  id: string;
  date: ISODate;
  start: ClockTime;
  end: ClockTime;
  title: string;
  type: EventType;
  /** Names of the others in it. */
  with: string[];
  hasNote: boolean;
  hasBriefing: boolean;
}

/** GET /api/meeting-prep */
export interface MeetingList {
  upcoming: MeetingListItem[];
  /** Latest first. */
  past: MeetingListItem[];
}

export interface MeetingParticipant extends PersonRef {
  teamName: string | null;
  openTickets: number;
  openPoints: number;
  /** What needs attention with them and, for a manager, with their people. */
  attention: AttentionItem[];
  /** The last time we were in a meeting together. */
  lastMet: ISODate | null;
}

/** GET /api/meeting-prep/:id — what the system knows about a meeting; the briefing is written from it. */
export interface MeetingPrep {
  meeting: MeetingListItem & { description: string };
  today: ISODate;
  participants: MeetingParticipant[];
  /** Invited people the system knows nothing else about. */
  others: string[];
  /** The sprints it is about: named in it, or else the ones its participants work on. */
  sprints: Pick<
    ProjectSummary,
    'id' | 'name' | 'target' | 'progress' | 'expectedProgress' | 'health' | 'healthText'
  >[];
  initiatives: NamedRef[];
  worlds: NamedRef[];
  /** Open tasks worth raising, most urgent first. */
  issues: TaskBrief[];
  /** The previous meeting of the same series, or two weeks back when there is none. */
  since: { date: ISODate; previous: boolean };
  /** Tasks closed since then. */
  closed: TaskBrief[];
  /** Summaries of earlier meetings that bear on this one, the same series first. */
  pastNotes: (MeetingNote & { sameSeries: boolean })[];
  note: MeetingNote | null;
  briefing: MeetingBriefing | null;
  /** Tasks found in the summary; null before it was searched. */
  followUps: MeetingFollowUp[] | null;
  followUpOptions: FollowUpOptions;
}

export type ScheduleKind = 'daily' | 'weekly' | 'digest' | 'meetings' | 'custom';

/** What a scheduled task is set to: which document, for which team, on which days and at what time. */
export interface ScheduleInput {
  name: string;
  kind: ScheduleKind;
  teamId: string;
  /** The request, for `custom`. */
  prompt: string;
  /** 0 = Sunday … 6 = Saturday. */
  days: number[];
  time: ClockTime;
}

export interface ScheduledTask extends ScheduleInput {
  id: string;
  enabled: boolean;
  /** The data mode it was created in; it runs only in that mode. */
  mode: DataMode;
  teamName: string | null;
  running: boolean;
  last: { at: string; ok: boolean } | null;
}

/** GET /api/schedules */
export interface SchedulesData {
  mode: DataMode;
  teams: TeamOption[];
  schedules: ScheduledTask[];
}

/** One run of a scheduled task: the document, or why it failed. */
export interface ScheduleResult {
  at: string;
  ok: boolean;
  mode: DataMode;
  note?: string;
  markdown?: string;
  error?: string;
  /** When the user first opened it; missing until then. */
  readAt?: string;
}

/** The latest document of one scheduled task, for the desk. */
export interface ReadyDocument extends ScheduleResult {
  scheduleId: string;
  name: string;
  teamName: string | null;
}

/** GET /api/schedules/ready */
export interface ReadyData {
  /** Newest first. */
  documents: ReadyDocument[];
  /** For the mark in the menu; 0 when the user hid the card that shows them. */
  unread: number;
}

/** A rated answer of the chat. */
export interface FeedbackItem {
  id: string;
  rating: 'up' | 'down';
  reason: string | null;
  question: string;
  answer: string;
  at: string;
}

/** GET /api/idea/options — what the idea wizard offers to choose from. */
export interface IdeaOptions {
  /** Plans can be created only with the mock data. */
  editable: boolean;
  /** The model is available for suggestions. */
  llm: boolean;
  today: ISODate;
  people: Pick<Person, 'id' | 'fullName' | 'role'>[];
  worlds: (NamedRef & { description: string; files: number })[];
  iterations: string[];
}

/** POST /api/idea/capacity — each person's free time and current load in the sprint's dates. */
export interface IdeaCapacity {
  from: ISODate;
  until: ISODate;
  hoursPerPoint: number;
  people: (Pick<Person, 'id' | 'fullName' | 'role' | 'skills' | 'training'> & {
    freeHours: number | null;
    loadHours: number;
    earlierTasks: string[];
  })[];
}

// ── Connections ──

export type SourceId =
  'jira' | 'github' | 'gitlab' | 'confluence' | 'matomo' | 'calendar' | 'exchange' | 'microsoft';

/** Claude in the cloud, or a model of the organization. */
export type ModelProvider = 'claude' | 'organization';
/** How to sign in to the organization's model: as the Windows user, with a key, or not at all. */
export type OrgModelSignIn = 'windows' | 'key' | 'none';

/** The model the app talks to. The keys themselves are never sent. */
export interface ModelStatus {
  provider: ModelProvider;
  /** Everything the chosen model needs is filled in. */
  ready: boolean;
  claude: { model: string; hasKey: boolean };
  organization: {
    baseUrl: string;
    model: string;
    signIn: OrgModelSignIn;
    ssoHosts: string;
    hasKey: boolean;
  };
}

/** What the settings screen sends to change the model. An empty key keeps the saved one. */
export interface ModelChange {
  provider: ModelProvider;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  signIn?: OrgModelSignIn;
  ssoHosts?: string;
}

/** A calendar shared with the user, read through Microsoft. */
export interface SharedCalendar {
  name: string;
  owner: string;
  email: string;
  error: string | null;
}

/** One data source: whether it is connected, and its last sync. */
export interface SourceStatus {
  id: SourceId;
  label: string;
  configured: boolean;
  /** One of the ways to connect Outlook. Several can be connected, and one is in use. */
  isOutlook: boolean;
  /** Connected, and its data is what the app shows. */
  isActive: boolean;
  /** How it is connected, e.g. the site and the e-mail. */
  hint: string | null;
  syncedAt: string | null;
  /** What the last sync brought, in a line. */
  summary: string | null;
  error: string | null;
  /** Microsoft only: the calendars shared with the user. */
  details: SharedCalendar[] | null;
}

/** A Microsoft sign-in waiting for the user to enter its code on Microsoft's page. */
export interface MicrosoftLogin {
  userCode: string;
  url: string;
  error: string | null;
}

/** Jira of Atlassian's cloud, or a server of the organization. */
export type JiraKind = 'cloud' | 'organization';

/** The start of a link that opens a draft in Outlook on the web; its fields are added as `&name=value`. */
export interface OutlookDrafts {
  meeting: string;
  mail: string;
}

export interface ConnectionStatus {
  mode: DataMode;
  anyConnected: boolean;
  /** At least one source was synced, so real data can be shown. */
  canUseLive: boolean;
  syncing: boolean;
  microsoftLogin: MicrosoftLogin | null;
  outlookDrafts: OutlookDrafts;
  /** The kind of Jira in use, and those whose details are saved. */
  jiraKinds: { active: JiraKind | null; saved: JiraKind[] };
  sources: SourceStatus[];
}

// ── Graphs added in words (dashboards) ──

export type ChartKind = 'bar' | 'donut' | 'line' | 'stat' | 'list';
export type ChartSource = 'tasks' | 'commits' | 'visits' | 'pages' | 'events';

/** How the systems are used, from Matomo: totals per site per day, with nothing about single users. */
export interface UsageData {
  sites: NamedRef[];
  visits: {
    site: string;
    date: ISODate;
    visits: number;
    /** Unique within the day only. */
    visitors: number;
    /** Time spent, all visits together. */
    seconds: number;
    bounces: number;
  }[];
  pages: {
    site: string;
    date: ISODate;
    page: string;
    views: number;
    seconds: number;
    /** Load time, all views together. */
    loadMs: number;
  }[];
  events: { site: string; date: ISODate; category: string; action: string; count: number }[];
  /** Unique visitors of each week (by its Sunday): Matomo counts them, they cannot be added up from the days. */
  weeks: { site: string; week: ISODate; visitors: number }[];
}

/** How a project's systems were used this week, next to the week before. */
export interface UsageSummary {
  /** The Sunday that starts this week. */
  from: ISODate;
  /** Unique visitors so far this week, and in all of last week. With several sites, one person may count twice. */
  visitors: number;
  visitorsLastWeek: number;
  /** This week so far, and the same days of last week. */
  visits: number;
  visitsBefore: number;
  pageviews: number;
  pageviewsBefore: number;
  actions: number;
  actionsBefore: number;
  sites: number;
}

/** A graph's definition, as the chart agent wrote it and the server checked it. */
export interface ChartSpec {
  title: string;
  chart: ChartKind;
  source: ChartSource;
  measure: string;
  group_by?: string;
  split_by?: string;
  interval?: string;
  /** A line chart that adds up over time. */
  cumulative?: boolean;
  [filter: string]: unknown;
}

/** A category of a bar or donut chart, or a part of a bar. */
export interface ChartGroup {
  key: string;
  label: string;
  value: number | null;
  /** A date to show as one (the key is the date). */
  date?: boolean;
  /** A page of the thing itself, e.g. a person. */
  href?: string;
  /** Keeps the colour that statuses have everywhere. */
  status?: TaskStatus;
  /** Its place in the fixed series colours; past them it is "other". */
  slot?: number;
  other?: boolean;
  parts?: ChartGroup[];
}

export interface ChartPoint {
  date: ISODate;
  value: number | null;
}

/** A row of a list chart: a task, or a commit. */
export interface ChartRow {
  key: string;
  title: string;
  who: string;
  status?: TaskStatus;
  points?: number;
  due?: ISODate | null;
  date?: ISODate;
  hash?: string;
}

/** What a graph shows; which fields are there depends on the kind of chart. */
export interface ChartData {
  value?: number | null;
  count?: number;
  points?: ChartPoint[];
  weekly?: boolean;
  rows?: ChartRow[];
  groups?: ChartGroup[];
}

export interface DashboardWidget {
  id: string;
  /** What the user asked for, in their words. */
  request: string;
  spec: ChartSpec;
  data: ChartData;
  visible: boolean;
}

/** The graphs of a screen: which built-in ones are shown, and the ones added in words. */
export interface DashboardBoard {
  today?: ISODate;
  /** The model is available, so graphs can be added. */
  canCreate: boolean;
  /** A built-in graph that is itself a definition (a project's) also carries it and its data. */
  builtins: { id: string; title: string; visible: boolean; spec?: ChartSpec; data?: ChartData }[];
  widgets: DashboardWidget[];
}

// ── Answers of actions ──

/** What a change in Jira (or a scheduled task made from the chat) answers: what it made, and a warning. */
export interface ChangeResult {
  key?: string | null;
  warning?: string;
}

/** A content world as one project sees it: linked to the project or not. */
export interface ProjectWorld extends NamedRef {
  /** How many files were uploaded to it. */
  files: number;
  linked: boolean;
  /** Projects of this sprint that already bring the world in. */
  via: NamedRef[];
}

// ── "צור רעיון": the model's proposals ──

/** POST /api/idea/project — a project, a first sprint and content worlds, from the idea. */
export interface IdeaProjectProposal {
  project: { name: string; description: string; goal: string };
  sprint: { name: string; description: string; weeks: number };
  worldIds: string[];
  newWorld: { name: string; description: string } | null;
  questions: string[];
}

/** POST /api/idea/tasks — the sprint's tasks. */
export interface IdeaTasksProposal {
  tasks: { title: string; description: string; type: TaskType; points: number; due: ISODate }[];
}

/** POST /api/idea/assign — who fits each task, in the tasks' order (null where no one fits). */
export interface IdeaAssignments {
  assignments: ({ assignee: string; reason: string } | null)[];
}

// ── Search ──

export interface SearchHit {
  id: string;
  title: string;
  /** Role and city, a description, or a task's assignee and status. */
  subtitle: string;
}

/** GET /api/search?q=…&type=… — the hits, by group; a group the filter left out is empty. */
export interface SearchResults {
  people: SearchHit[];
  projects: SearchHit[];
  tasks: SearchHit[];
}

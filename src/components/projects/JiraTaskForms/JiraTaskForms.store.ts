/** Someone in Jira who can own a task. */
export type JiraPerson = { accountId: string; name: string };

/** GET /api/jira/projects/:key/options — what a new task in a Jira project can be. */
export type JiraOptions = {
  types: { id: string; name: string }[];
  people: JiraPerson[];
  /** The project has a story-points field. */
  hasPoints: boolean;
};

/** GET /api/jira/issues/:key — a task as Jira has it now, with what can be done to it. */
export type JiraIssue = {
  summary: string;
  description: string;
  assignee: string;
  due: string | null;
  points: number | null;
  status: string;
  transitions: { id: string; name: string }[];
  people: JiraPerson[];
  hasPoints: boolean;
  comments: { id: string; author: string; date: string; text: string }[];
};

/** The fields of a task form, as typed. */
export type JiraValues = {
  summary: string;
  description: string;
  assignee: string;
  due: string;
  points: string;
};

export const EMPTY: JiraValues & { type: string } = {
  summary: '',
  description: '',
  assignee: '',
  due: '',
  points: '',
  type: '',
};

/** What the edit form can change; only what was changed is sent. */
export const EDITABLE: (keyof JiraValues)[] = [
  'summary',
  'description',
  'assignee',
  'due',
  'points',
];

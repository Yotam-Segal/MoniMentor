// Every screen of the app: its address, the menu item it belongs to, and the page it shows.
import type { ReactNode } from 'react';
import AgentPage from '@/pages/agent/AgentPage/AgentPage.tsx';
import ChatsPage from '@/pages/agent/ChatsPage/ChatsPage.tsx';
import DailyPage from '@/pages/agent/DailyPage/DailyPage.tsx';
import DigestPage from '@/pages/agent/DigestPage/DigestPage.tsx';
import FeedbackPage from '@/pages/agent/FeedbackPage/FeedbackPage.tsx';
import IdeaPage from '@/pages/agent/IdeaPage/IdeaPage.tsx';
import JiraAgentPage from '@/pages/agent/JiraAgentPage/JiraAgentPage.tsx';
import OutlookAgentPage from '@/pages/agent/OutlookAgentPage/OutlookAgentPage.tsx';
import SchedulesPage from '@/pages/agent/SchedulesPage/SchedulesPage.tsx';
import WeeklyPage from '@/pages/agent/WeeklyPage/WeeklyPage.tsx';
import ConnectionsPage from '@/pages/connections/ConnectionsPage/ConnectionsPage.tsx';
import InitiativePage from '@/pages/initiatives/InitiativePage/InitiativePage.tsx';
import InitiativesPage from '@/pages/initiatives/InitiativesPage/InitiativesPage.tsx';
import OrgPage from '@/pages/people/OrgPage/OrgPage.tsx';
import PersonPage from '@/pages/people/PersonPage/PersonPage.tsx';
import SchedulePage from '@/pages/people/SchedulePage/SchedulePage.tsx';
import ProjectPage from '@/pages/projects/ProjectPage/ProjectPage.tsx';
import ProjectsPage from '@/pages/projects/ProjectsPage/ProjectsPage.tsx';
import TaskPage from '@/pages/projects/TaskPage/TaskPage.tsx';
import WorldPage from '@/pages/worlds/WorldPage/WorldPage.tsx';
import WorldsPage from '@/pages/worlds/WorldsPage/WorldsPage.tsx';

/** The items of the side menu; a screen lights up the item it belongs to. */
export type Section =
  'desk' | 'agents' | 'initiatives' | 'projects' | 'worlds' | 'org' | 'feedback' | 'connections';

/** What a page may need beyond its address: the `:name` parts of the path, and the app's own actions. */
export type RouteContext = {
  params: Record<string, string>;
  /** The last source was disconnected: back to the setup screen. */
  onDisconnected: () => void;
};

export type RouteDef = {
  /** e.g. `/project/:id`; a `:name` part matches any one segment. */
  path: string;
  section?: Section;
  render: (context: RouteContext) => ReactNode;
  /** The screen is a chat itself, so the floating chat is hidden on it. */
  hideChat?: boolean;
};

const MY_DESK = () => <PersonPage id="me" />;

export const ROUTES: RouteDef[] = [
  { path: '/', section: 'desk', render: MY_DESK },
  { path: '/work', section: 'desk', render: MY_DESK },
  { path: '/schedule/:id', render: ({ params }) => <SchedulePage id={params.id} /> },

  { path: '/agent', section: 'agents', render: () => <AgentPage />, hideChat: true },
  { path: '/idea', section: 'agents', render: () => <IdeaPage /> },
  { path: '/daily', section: 'agents', render: () => <DailyPage /> },
  { path: '/weekly', section: 'agents', render: () => <WeeklyPage /> },
  { path: '/digest', section: 'agents', render: () => <DigestPage /> },
  { path: '/jira-agent', section: 'agents', render: () => <JiraAgentPage /> },
  { path: '/outlook-agent', section: 'agents', render: () => <OutlookAgentPage /> },
  { path: '/chats', section: 'agents', render: () => <ChatsPage /> },
  { path: '/schedules', section: 'agents', render: () => <SchedulesPage /> },

  { path: '/initiatives', section: 'initiatives', render: () => <InitiativesPage /> },
  {
    path: '/initiative/:id',
    section: 'initiatives',
    render: ({ params }) => <InitiativePage id={params.id} />,
  },

  { path: '/projects', section: 'projects', render: () => <ProjectsPage /> },
  {
    path: '/project/:id',
    section: 'projects',
    render: ({ params }) => <ProjectPage id={params.id} />,
  },
  { path: '/task/:id', render: ({ params }) => <TaskPage id={params.id} /> },

  { path: '/worlds', section: 'worlds', render: () => <WorldsPage /> },
  { path: '/world/:id', section: 'worlds', render: ({ params }) => <WorldPage id={params.id} /> },

  { path: '/org', section: 'org', render: () => <OrgPage /> },
  { path: '/person/:id', section: 'org', render: ({ params }) => <PersonPage id={params.id} /> },

  { path: '/feedback', section: 'feedback', render: () => <FeedbackPage /> },
  {
    path: '/connections',
    section: 'connections',
    render: ({ onDisconnected }) => <ConnectionsPage onDisconnected={onDisconnected} />,
  },
];

/** An unknown address shows the desk. */
export const FALLBACK_ROUTE: RouteDef = ROUTES[0];

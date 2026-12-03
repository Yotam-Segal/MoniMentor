import { useEffect, useState } from 'react';
import SideNav from './components/layout/SideNav.jsx';
import WorldsPage from './pages/worlds/WorldsPage.jsx';
import WorldPage from './pages/worlds/WorldPage.jsx';
import ChatPopup from './chat/ChatPopup.jsx';
import AgentPage from './pages/agent/AgentPage.jsx';
import PersonPage from './pages/people/PersonPage.jsx';
import OrgPage from './pages/people/OrgPage.jsx';
import ProjectsPage from './pages/projects/ProjectsPage.jsx';
import TaskPage from './pages/projects/TaskPage.jsx';
import SchedulePage from './pages/people/SchedulePage.jsx';
import ProjectPage from './pages/projects/ProjectPage.jsx';
import WeeklyPage from './pages/agent/WeeklyPage.jsx';
import DigestPage from './pages/agent/DigestPage.jsx';
import DailyPage from './pages/agent/DailyPage.jsx';
import FeedbackPage from './pages/agent/FeedbackPage.jsx';
import JiraAgentPage from './pages/agent/JiraAgentPage.jsx';
import OutlookAgentPage from './pages/agent/OutlookAgentPage.jsx';
import ChatsPage from './pages/agent/ChatsPage.jsx';
import SchedulesPage from './pages/agent/SchedulesPage.jsx';
import ConnectionsPage from './pages/connections/ConnectionsPage.jsx';
import SetupPage from './pages/connections/SetupPage.jsx';
import InitiativesPage from './pages/initiatives/InitiativesPage.jsx';
import InitiativePage from './pages/initiatives/InitiativePage.jsx';
import IdeaPage from './pages/agent/IdeaPage.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import { api, skippedSetup, setSkippedSetup } from './lib/api.js';

// Tiny hash router: #/ (my desk, the landing page) , #/agent , #/daily , #/org , #/person/:id , #/project/:id
function useRoute() {
  const read = () => window.location.hash.replace(/^#/, '') || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

const NAV = [
  { href: '#/', icon: 'desk', label: 'שולחן עבודה', match: (r) => r === '/' || r === '/work' },
  { href: '#/agent', icon: 'agents', label: 'סוכנים', match: (r) => ['/agent', '/idea', '/daily', '/weekly', '/digest', '/jira-agent', '/outlook-agent', '/chats', '/schedules'].includes(r) },
  { href: '#/initiatives', icon: 'initiatives', label: 'פרויקטים', match: (r) => r === '/initiatives' || r.startsWith('/initiative/') },
  { href: '#/projects', icon: 'projects', label: 'ספרינטים', match: (r) => r === '/projects' || r.startsWith('/project/') },
  { href: '#/worlds', icon: 'worlds', label: 'עולמות תוכן', match: (r) => r === '/worlds' || r.startsWith('/world/') },
  { href: '#/org', icon: 'org', label: 'מבנה ארגוני', match: (r) => r === '/org' || r.startsWith('/person/') },
  { href: '#/feedback', icon: 'feedback', label: 'משוב', match: (r) => r === '/feedback' },
  { href: '#/connections', icon: 'connections', label: 'חיבורים', match: (r) => r === '/connections' },
];

export default function App() {
  const route = useRoute();
  // 'checking' -> 'setup' (nothing connected on entry, or just disconnected) -> 'app'
  const [stage, setStage] = useState('checking');

  useEffect(() => {
    api('GET', '/api/connections')
      .then((s) => setStage(s.anyConnected || skippedSetup() ? 'app' : 'setup'))
      .catch(() => setStage('app')); // server down: the pages show their own errors
  }, []);

  const finishSetup = () => {
    setSkippedSetup(true);
    window.location.hash = '#/';
    setStage('app');
  };
  const disconnected = () => {
    setSkippedSetup(false);
    setStage('setup');
  };

  if (stage === 'checking') return null;
  if (stage === 'setup') return <SetupPage onDone={finishSetup} />;

  let page;
  if (route === '/agent') page = <AgentPage />;
  else if (route === '/idea') page = <IdeaPage />;
  else if (route === '/jira-agent') page = <JiraAgentPage />;
  else if (route === '/chats') page = <ChatsPage />;
  else if (route === '/schedules') page = <SchedulesPage />;
  else if (route === '/outlook-agent') page = <OutlookAgentPage />;
  else if (route === '/org') page = <OrgPage />;
  else if (route === '/projects') page = <ProjectsPage />;
  else if (route === '/initiatives') page = <InitiativesPage />;
  else if (route.startsWith('/initiative/')) page = <InitiativePage key={route} id={route.split('/')[2]} />;
  else if (route === '/worlds') page = <WorldsPage />;
  else if (route.startsWith('/world/')) page = <WorldPage key={route} id={route.split('/')[2]} />;
  else if (route === '/weekly') page = <WeeklyPage />;
  else if (route === '/daily') page = <DailyPage />;
  else if (route === '/digest') page = <DigestPage />;
  else if (route === '/feedback') page = <FeedbackPage />;
  else if (route === '/connections') page = <ConnectionsPage onDisconnected={disconnected} />;
  else if (route.startsWith('/schedule/')) page = <SchedulePage key={route} id={route.split('/')[2]} />;
  else if (route.startsWith('/task/')) page = <TaskPage key={route} id={route.split('/')[2]} />;
  else if (route.startsWith('/project/')) page = <ProjectPage key={route} id={route.split('/')[2]} />;
  else if (route.startsWith('/person/')) {
    const id = route.split('/')[2];
    page = <PersonPage key={id} id={id} />;
  } else page = <PersonPage key="me" id="me" />;

  return (
    <div className="shell">
      <SideNav items={NAV} route={route} />
      <div className="page"><ErrorBoundary key={route}>{page}</ErrorBoundary></div>
      <ChatPopup hidden={route === '/agent'} />
    </div>
  );
}

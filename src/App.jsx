import { useEffect, useState } from 'react';
import GlobalSearch from './components/GlobalSearch.jsx';
import ChatPopup from './chat/ChatPopup.jsx';
import AgentPage from './pages/agent/AgentPage.jsx';
import PersonPage from './pages/people/PersonPage.jsx';
import OrgPage from './pages/people/OrgPage.jsx';
import ProjectsPage from './pages/projects/ProjectsPage.jsx';
import TaskPage from './pages/projects/TaskPage.jsx';
import SchedulePage from './pages/people/SchedulePage.jsx';
import ProjectPage from './pages/projects/ProjectPage.jsx';
import WeeklyPage from './pages/agent/WeeklyPage.jsx';
import DailyPage from './pages/agent/DailyPage.jsx';
import FeedbackPage from './pages/agent/FeedbackPage.jsx';
import JiraAgentPage from './pages/agent/JiraAgentPage.jsx';
import OutlookAgentPage from './pages/agent/OutlookAgentPage.jsx';
import ChatsPage from './pages/agent/ChatsPage.jsx';
import SchedulesPage from './pages/agent/SchedulesPage.jsx';
import ConnectionsPage from './pages/connections/ConnectionsPage.jsx';
import SetupPage from './pages/connections/SetupPage.jsx';
import { api, skippedSetup, setSkippedSetup } from './pages/connections/api.js';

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
  { href: '#/', label: 'שולחן עבודה', match: (r) => r === '/' || r === '/work' },
  { href: '#/agent', label: 'סוכנים', match: (r) => ['/agent', '/daily', '/weekly', '/jira-agent', '/outlook-agent', '/chats', '/schedules'].includes(r) },
  { href: '#/projects', label: 'פרויקטים', match: (r) => r === '/projects' || r.startsWith('/project/') },
  { href: '#/org', label: 'המבנה הארגוני', match: (r) => r === '/org' || r.startsWith('/person/') },
  { href: '#/feedback', label: 'משוב', match: (r) => r === '/feedback' },
  { href: '#/connections', label: 'חיבורים', match: (r) => r === '/connections' },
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
  else if (route === '/jira-agent') page = <JiraAgentPage />;
  else if (route === '/chats') page = <ChatsPage />;
  else if (route === '/schedules') page = <SchedulesPage />;
  else if (route === '/outlook-agent') page = <OutlookAgentPage />;
  else if (route === '/org') page = <OrgPage />;
  else if (route === '/projects') page = <ProjectsPage />;
  else if (route === '/weekly') page = <WeeklyPage />;
  else if (route === '/daily') page = <DailyPage />;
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
      <nav className="nav">
        <a className="brand" href="#/" title="לשולחן העבודה">
          <span className="logo">M</span>
          <span className="name">MoniMentor</span>
        </a>
        <GlobalSearch />
        <div className="links">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className={n.match(route) ? 'active' : ''}>
              {n.label}
            </a>
          ))}
        </div>
      </nav>
      <div className="page">{page}</div>
      <ChatPopup hidden={route === '/agent'} />
    </div>
  );
}

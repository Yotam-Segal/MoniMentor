import ChatPopup from './chat/ChatPopup.tsx';
import SideNav from './components/layout/SideNav/SideNav.tsx';
import { useSetupStage } from './components/connections/useSetupStage.ts';
import SetupPage from './pages/connections/SetupPage/SetupPage.tsx';
import Router from './router/Router.tsx';
import { useRoute } from './router/useRoute.ts';

// The app: the setup screen until a source is connected (or skipped), then the menu, the page and the chat.
export default function App() {
  const setup = useSetupStage();
  const { address, ...match } = useRoute();

  if (setup.stage === 'checking') return null;
  if (setup.stage === 'setup') return <SetupPage onDone={setup.finish} />;

  return (
    <div className="shell">
      <SideNav section={match.route.section} />
      <div className="page">
        <Router address={address} match={match} onDisconnected={setup.restart} />
      </div>
      <ChatPopup hidden={Boolean(match.route.hideChat)} />
    </div>
  );
}

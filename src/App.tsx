import ChatPopup from './chat/ChatPopup.tsx';
import ReadyProvider from './components/schedules/ReadyProvider.tsx';
import SideNav from './components/layout/SideNav/SideNav.tsx';
import { useSetupStage } from './components/connections/useSetupStage.ts';
import SetupPage from './pages/connections/SetupPage/SetupPage.tsx';
import Router from './router/Router.tsx';
import { usePreferences } from './lib/preferences.ts';
import { useRoute } from './router/useRoute.ts';

// The app: the setup screen until a source is connected (or skipped), then the menu, the page and the chat.
export default function App() {
  const setup = useSetupStage();
  const { address, ...match } = useRoute();
  const { chatButton } = usePreferences();

  if (setup.stage === 'checking') return null;
  if (setup.stage === 'setup') return <SetupPage onDone={setup.finish} />;

  return (
    <ReadyProvider>
      <div className="shell" data-section={match.route.section}>
        <SideNav section={match.route.section} />
        <div className="page">
          <Router address={address} match={match} onDisconnected={setup.restart} />
        </div>
        <ChatPopup hidden={Boolean(match.route.hideChat) || !chatButton} />
      </div>
    </ReadyProvider>
  );
}

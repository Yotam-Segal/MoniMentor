import PageTitle from '@/components/ui/PageTitle.tsx';
import ConnectionsSettings from './ConnectionsSettings.tsx';
import GeneralSettings from './GeneralSettings.tsx';
import { TABS, type SettingsTab } from './SettingsPage.store.ts';
import styles from './SettingsPage.module.css';

type SettingsPageProps = {
  tab: SettingsTab;
  /** Called when the last connection was removed: the app goes back to the first-time setup. */
  onDisconnected: () => void;
};

// The settings: how the app looks and works in this browser, and the sources it is connected to.
export default function SettingsPage({ tab, onDisconnected }: SettingsPageProps) {
  return (
    <section className={`wide ${styles.page}`}>
      <PageTitle icon="settings">הגדרות</PageTitle>
      <nav className={styles.tabs} aria-label="חלקי ההגדרות">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={t.href}
            className={t.id === tab ? styles.current : undefined}
            aria-current={t.id === tab ? 'page' : undefined}
          >
            {t.label}
          </a>
        ))}
      </nav>
      {tab === 'connections' ? (
        <ConnectionsSettings onDisconnected={onDisconnected} />
      ) : (
        <GeneralSettings />
      )}
    </section>
  );
}

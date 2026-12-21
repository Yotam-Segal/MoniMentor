import type { ReactNode } from 'react';
import styles from './SettingsPage.module.css';

type SettingRowProps = {
  label: string;
  hint?: string;
  /** The control that changes the setting. */
  children: ReactNode;
};

// One setting: its name and explanation on one side, its control on the other.
export default function SettingRow({ label, hint, children }: SettingRowProps) {
  return (
    <div className={styles.row}>
      <div className={styles.about}>
        <strong>{label}</strong>
        {hint && <small className="muted">{hint}</small>}
      </div>
      <div className={`orgfilter ${styles.control}`}>{children}</div>
    </div>
  );
}

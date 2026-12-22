import SettingRow from './SettingRow.tsx';
import type { Choices } from './SettingsPage.store.ts';
import styles from './SettingsPage.module.css';

type ChoiceSettingProps<T> = {
  label: string;
  hint?: string;
  choices: Choices<T>;
  value: T;
  onChange: (value: T) => void;
};

// A setting with a few options side by side; the chosen one is lit.
export default function ChoiceSetting<T extends string | boolean>({
  label,
  hint,
  choices,
  value,
  onChange,
}: ChoiceSettingProps<T>) {
  return (
    <SettingRow label={label} hint={hint}>
      <div className={styles.choices} role="group" aria-label={label}>
        {choices.map(([option, name]) => (
          <button
            key={String(option)}
            type="button"
            className={option === value ? 'on' : ''}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {name}
          </button>
        ))}
      </div>
    </SettingRow>
  );
}

import IconSwap from '@/components/ui/IconSwap.tsx';
import { isLight, savePreferences, usePreferences } from '@/lib/preferences.ts';

// Switches between night mode and day mode. The button names the mode it leads to.
export default function ThemeToggle() {
  const light = isLight(usePreferences());
  const label = light ? 'מצב לילה' : 'מצב יום';

  const handleToggle = () => savePreferences({ theme: light ? 'dark' : 'light' });

  return (
    <button
      type="button"
      className="navbtn themetoggle"
      onClick={handleToggle}
      title={`מעבר ל${label}`}
      aria-label={`מעבר ל${label}`}
    >
      <IconSwap off="sun" onIcon="moon" on={light} size={21} />
      <span className="label">{label}</span>
    </button>
  );
}

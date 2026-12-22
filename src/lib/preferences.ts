// The user's choices about how the app looks and opens. Kept in this browser, and applied to the whole document.
import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light' | 'system';
export type Motion = 'system' | 'on' | 'off';
export type TextSize = 'normal' | 'large' | 'larger';
export type TextWeight = 'light' | 'normal' | 'bold';

export type Preferences = {
  theme: Theme;
  /** Animations; `system` follows the computer's "reduce motion" setting. */
  motion: Motion;
  textSize: TextSize;
  /** How thick the text is, everywhere in the app. */
  textWeight: TextWeight;
  /** The address of the screen the app opens on, e.g. `/daily`. */
  startScreen: string;
  /** The floating chat button on every screen. */
  chatButton: boolean;
};

const KEY = 'mm.preferences'; // the theme is also read by index.html before the first paint
const OLD_THEME_KEY = 'mm.theme'; // where the theme was kept before the settings screen existed

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'dark',
  motion: 'system',
  textSize: 'normal',
  textWeight: 'normal',
  startScreen: '/',
  chatButton: true,
};

const TEXT_ZOOM: Record<TextSize, string> = { normal: '1', large: '1.1', larger: '1.2' };

const systemLight = window.matchMedia('(prefers-color-scheme: light)');
const systemReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function load(): Preferences {
  try {
    const oldTheme = localStorage.getItem(OLD_THEME_KEY) === 'light' ? 'light' : 'dark';
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { ...DEFAULT_PREFERENCES, theme: oldTheme, ...saved };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

let current = load();
const listeners = new Set<() => void>();

/** Whether day mode is on, also when the computer decides. */
export const isLight = ({ theme }: Preferences): boolean =>
  theme === 'system' ? systemLight.matches : theme === 'light';

/** Whether animations are off, also when the computer decides. */
export const isMotionOff = ({ motion }: Preferences): boolean =>
  motion === 'system' ? systemReducedMotion.matches : motion === 'off';

// The styles read these from the root element.
function apply() {
  const root = document.documentElement;
  root.dataset.theme = isLight(current) ? 'light' : 'dark';
  root.dataset.motion = isMotionOff(current) ? 'off' : 'on';
  root.dataset.textWeight = current.textWeight;
  root.style.setProperty('--text-zoom', TEXT_ZOOM[current.textSize] ?? '1');
}

function publish(next: Preferences) {
  current = next;
  apply();
  listeners.forEach((notify) => notify());
}

apply();
// The computer's own settings may change while the app is open.
systemLight.addEventListener('change', () => publish({ ...current }));
systemReducedMotion.addEventListener('change', () => publish({ ...current }));

export const readPreferences = (): Preferences => current;

/** Changes some of the preferences, at once and for the next visits. */
export function savePreferences(changes: Partial<Preferences>): void {
  publish({ ...current, ...changes });
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* the choice just won't be remembered */
  }
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

/** The preferences, kept up to date on screen. */
export const usePreferences = (): Preferences => useSyncExternalStore(subscribe, readPreferences);

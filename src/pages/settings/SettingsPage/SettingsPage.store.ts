// The settings screen's tabs and the options of each choice.
import type { Motion, TextSize, TextWeight, Theme } from '@/lib/preferences.ts';

export type SettingsTab = 'general' | 'connections';

export const TABS: { id: SettingsTab; href: string; label: string }[] = [
  { id: 'general', href: '#/settings', label: 'כללי' },
  { id: 'connections', href: '#/settings/connections', label: 'חיבורים' },
];

/** [value, label] pairs. */
export type Choices<T> = [T, string][];

export const THEME_CHOICES: Choices<Theme> = [
  ['dark', 'לילה'],
  ['light', 'יום'],
  ['system', 'לפי המחשב'],
];

export const MOTION_CHOICES: Choices<Motion> = [
  ['on', 'פועלות'],
  ['off', 'כבויות'],
  ['system', 'לפי המחשב'],
];

export const TEXT_SIZE_CHOICES: Choices<TextSize> = [
  ['normal', 'רגיל'],
  ['large', 'גדול'],
  ['larger', 'גדול מאוד'],
];

export const TEXT_WEIGHT_CHOICES: Choices<TextWeight> = [
  ['light', 'דק'],
  ['normal', 'רגיל'],
  ['bold', 'עבה'],
];

export const CHAT_BUTTON_CHOICES: Choices<boolean> = [
  [true, 'מוצג'],
  [false, 'מוסתר'],
];

export const START_SCREENS: [string, string][] = [
  ['/', 'שולחן עבודה'],
  ['/agent', 'סוכנים'],
  ['/daily', 'דיילי'],
  ['/weekly', 'תכנון שבועי'],
  ['/projects', 'ספרינטים'],
  ['/initiatives', 'פרויקטים'],
  ['/org', 'מבנה ארגוני'],
];

// What the loader says while a change of connection or a sync runs.
export const SYNC_STEPS = ['מתחבר למקורות…', 'מושך נתונים…'];

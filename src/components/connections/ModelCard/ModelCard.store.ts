import type { SelectOptions } from '@/components/ui/SelectField.tsx';

export const PROVIDERS: SelectOptions = [
  ['claude', 'Claude (בענן, דורש אינטרנט)'],
  ['organization', 'מודל של הארגון (גם ברשת סגורה)'],
];

export const SIGN_INS: SelectOptions = [
  ['windows', 'משתמש Windows (דרך Open WebUI)'],
  ['key', 'מפתח API'],
  ['none', 'ללא התחברות'],
];

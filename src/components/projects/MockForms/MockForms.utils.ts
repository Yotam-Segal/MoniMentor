import type { SelectOptions } from '@/components/ui/SelectField.tsx';
import type { MockOptions } from './MockForms.store.ts';

/** The people to choose an owner from, after "choose…". */
export const owners = (people: MockOptions['people']): SelectOptions => [
  ['', 'בחרו…'],
  ...people.map((p): [string, string] => [p.id, p.fullName]),
];

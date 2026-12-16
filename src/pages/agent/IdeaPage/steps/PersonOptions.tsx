import type { IdeaOptions } from '@shared/types.ts';

// The people to choose from, as options of a <select>.
export default function PersonOptions({ people }: { people: IdeaOptions['people'] }) {
  return (
    <>
      {people.map((p) => (
        <option key={p.id} value={p.id}>
          {p.fullName} · {p.role}
        </option>
      ))}
    </>
  );
}

import type { OrgNode, PublicPerson } from '@shared/types.ts';

/** A node and everyone under it. */
export const flatten = (node: OrgNode): OrgNode[] => [node, ...node.reports.flatMap(flatten)];

/** A person as an option of a <select>: name and role. */
export const personOption = (p: PublicPerson) => (
  <option key={p.id} value={p.id}>
    {p.fullName} · {p.role}
  </option>
);

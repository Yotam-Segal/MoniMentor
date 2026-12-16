import type { OrgNode } from '@shared/types.ts';

// Every manager below the root (a node with reports) is a selectable team.
export function collectTeams(node: OrgNode, isRoot = true): OrgNode[] {
  const own = !isRoot && node.reports.length ? [node] : [];
  return [...own, ...node.reports.flatMap((r) => collectTeams(r, false))];
}

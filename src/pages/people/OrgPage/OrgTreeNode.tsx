import type { MouseEvent } from 'react';
import Avatar from '@/components/ui/Avatar.tsx';
import type { OrgNode } from '@shared/types.ts';

type OrgTreeNodeProps = {
  node: OrgNode;
  /** Edit mode: clicking a person selects them instead of opening their page. */
  onPick?: (id: string) => void;
  selectedId: string;
};

// A person in the org chart, and below them, recursively, the people who report to them.
export default function OrgTreeNode({ node, onPick, selectedId }: OrgTreeNodeProps) {
  const handlePick = (e: MouseEvent) => {
    e.preventDefault();
    onPick(node.id);
  };

  return (
    <li>
      <a
        className={`orgnode ${onPick && node.id === selectedId ? 'selected' : ''}`}
        href={`#/person/${node.id}`}
        title={node.role}
        onClick={onPick && handlePick}
      >
        <Avatar person={node} size={64} />
        <strong>{node.fullName}</strong>
        <small>{node.role}</small>
        {node.teamName && <em className="teamtag">{node.teamName}</em>}
      </a>
      {node.reports.length > 0 && (
        <ul>
          {node.reports.map((r) => (
            <OrgTreeNode key={r.id} node={r} onPick={onPick} selectedId={selectedId} />
          ))}
        </ul>
      )}
    </li>
  );
}

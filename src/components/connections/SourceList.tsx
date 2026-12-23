import type { ConnectionStatus } from '@shared/types.ts';
import JiraCard from './JiraCard.tsx';
import GitCard from './GitCard.tsx';
import OutlookCard from './OutlookCard.tsx';
import SourceCard from './SourceCard/SourceCard.tsx';

// Shown inside their own grouped cards, not as a plain card each.
const GROUPED = ['jira', 'github', 'gitlab'];

type SourceListProps = {
  status: ConnectionStatus;
  /** Gets the connections' status after every change. */
  onChange: (status: ConnectionStatus) => void;
};

// A card for every source. Jira and Outlook can be connected in several ways, chosen inside their card.
export default function SourceList({ status, onChange }: SourceListProps) {
  return (
    <>
      <JiraCard status={status} onChange={onChange} />
      <GitCard status={status} onChange={onChange} />
      {status.sources
        .filter((s) => !s.isOutlook && !GROUPED.includes(s.id))
        .map((s) => (
          <SourceCard key={s.id} source={s} login={status.microsoftLogin} onChange={onChange} />
        ))}
      <OutlookCard status={status} onChange={onChange} />
    </>
  );
}

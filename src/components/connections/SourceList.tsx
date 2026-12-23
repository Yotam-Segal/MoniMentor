import type { ConnectionStatus } from '@shared/types.ts';
import JiraCard from './JiraCard.tsx';
import OutlookCard from './OutlookCard.tsx';
import SourceCard from './SourceCard/SourceCard.tsx';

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
      {status.sources
        .filter((s) => !s.isOutlook && s.id !== 'jira')
        .map((s) => (
          <SourceCard key={s.id} source={s} login={status.microsoftLogin} onChange={onChange} />
        ))}
      <OutlookCard status={status} onChange={onChange} />
    </>
  );
}

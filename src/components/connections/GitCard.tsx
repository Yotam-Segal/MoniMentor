import { useState } from 'react';
import type { ConnectionStatus, SourceId, SourceStatus } from '@shared/types.ts';
import KindSelect from './KindSelect.tsx';
import SourceCard from './SourceCard/SourceCard.tsx';
import { FORMS } from './SourceCard/SourceCard.store.tsx';

type GitKind = Extract<SourceId, 'gitlab' | 'github'>;
const GIT_KINDS: { id: GitKind; label: string }[] = [
  { id: 'gitlab', label: 'GitLab' },
  { id: 'github', label: 'GitHub' },
];

type GitCardProps = {
  status: ConnectionStatus;
  onChange: (status: ConnectionStatus) => void;
};

// GitLab or GitHub — one card, one choice. GitLab is the default; a connected kind is shown and can be switched.
export default function GitCard({ status, onChange }: GitCardProps) {
  const byId = new Map(status.sources.map((s) => [s.id, s]));
  const connected = GIT_KINDS.map((k) => k.id).find((id) => byId.get(id)?.configured);
  const [picked, setPicked] = useState<GitKind | null>(null);
  const shown: GitKind = picked ?? connected ?? 'gitlab';

  return (
    <SourceCard
      key={shown}
      source={byId.get(shown) as SourceStatus}
      form={FORMS[shown]}
      title="GitLab / GitHub"
      login={null}
      onChange={onChange}
    >
      <KindSelect
        kinds={GIT_KINDS.map((k) => ({ ...k, saved: Boolean(byId.get(k.id)?.configured) }))}
        shown={shown}
        active={connected}
        busy={false}
        error=""
        onChoose={(id) => setPicked(id)}
      />
    </SourceCard>
  );
}

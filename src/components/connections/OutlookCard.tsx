import { useState } from 'react';
import { api } from '@/lib/api.ts';
import { useAction } from '@/lib/hooks.ts';
import type { ConnectionStatus, SourceId } from '@shared/types.ts';
import KindSelect from './KindSelect.tsx';
import SourceCard from './SourceCard/SourceCard.tsx';

type OutlookCardProps = {
  status: ConnectionStatus;
  onChange: (status: ConnectionStatus) => void;
};

// The ways to connect Outlook. Several can be saved and one is in use: choosing a saved one switches to it at once,
// and choosing another opens its form.
export default function OutlookCard({ status, onChange }: OutlookCardProps) {
  const { sources, microsoftLogin: login } = status;
  const ways = sources.filter((s) => s.isOutlook);
  const active = ways.find((s) => s.isActive);
  // The way on screen, when it is not the one in use.
  const [picked, setPicked] = useState<SourceId | null>(login ? 'microsoft' : null);
  const { busy, error, run } = useAction();
  const shown =
    ways.find((s) => s.id === picked) ?? active ?? ways.find((s) => s.configured) ?? ways[0];

  function handleStatus(next: ConnectionStatus) {
    setPicked(next.microsoftLogin ? 'microsoft' : null);
    onChange(next);
  }

  async function handleChoose(id: SourceId) {
    setPicked(id);
    if (!ways.find((s) => s.id === id)?.configured) return;
    const next = await run(() =>
      api<ConnectionStatus>('PUT', '/api/connections/outlook/active', { id })
    );
    if (next) onChange(next);
    setPicked(null);
  }

  return (
    <SourceCard
      key={shown.id}
      title="Outlook"
      source={shown}
      login={login}
      disabled={busy}
      onChange={handleStatus}
    >
      <KindSelect
        kinds={ways.map(({ id, label, configured }) => ({ id, label, saved: configured }))}
        shown={shown.id}
        active={active?.id}
        busy={busy}
        error={error}
        onChoose={handleChoose}
      />
    </SourceCard>
  );
}

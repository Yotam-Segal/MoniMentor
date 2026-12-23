import { useState } from 'react';
import { api } from '@/lib/api.ts';
import { useAction } from '@/lib/hooks.ts';
import type { ConnectionStatus, JiraKind } from '@shared/types.ts';
import KindSelect from './KindSelect.tsx';
import SourceCard from './SourceCard/SourceCard.tsx';
import { JIRA_FORMS, JIRA_KINDS } from './SourceCard/SourceCard.store.tsx';

type JiraCardProps = {
  status: ConnectionStatus;
  onChange: (status: ConnectionStatus) => void;
};

// Jira in the cloud or in the organization. Both can be saved and one is in use: choosing a saved one switches to it
// at once, and choosing the other opens its form.
export default function JiraCard({ status, onChange }: JiraCardProps) {
  const { active, saved } = status.jiraKinds;
  const source = status.sources.find((s) => s.id === 'jira');
  // The kind on screen, when it is not the one in use.
  const [picked, setPicked] = useState<JiraKind | null>(null);
  const { busy, error, run } = useAction();
  const shown = picked ?? active ?? 'cloud';

  function handleStatus(next: ConnectionStatus) {
    setPicked(null);
    onChange(next);
  }

  async function handleChoose(kind: JiraKind) {
    setPicked(kind);
    if (!saved.includes(kind)) return;
    const next =
      kind === active
        ? status
        : await run(() => api<ConnectionStatus>('PUT', '/api/connections/jira/active', { kind }));
    if (next) onChange(next);
    setPicked(null);
  }

  // The source is about the kind in use; the other one has only a form.
  const other = { configured: false, hint: null, syncedAt: null, summary: null, error: null };
  return (
    <SourceCard
      key={shown}
      source={shown === active ? source : { ...source, ...other }}
      form={JIRA_FORMS[shown]}
      login={null}
      disabled={busy}
      onChange={handleStatus}
    >
      <KindSelect
        kinds={JIRA_KINDS.map((kind) => ({ ...kind, saved: saved.includes(kind.id) }))}
        shown={shown}
        active={active ?? undefined}
        busy={busy}
        error={error}
        onChoose={handleChoose}
      />
    </SourceCard>
  );
}

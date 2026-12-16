import { useRef, useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import type { TeamOption } from '@shared/types.ts';

type TeamDocumentUrls = {
  /** POST { teamId } here writes the document. */
  document: string;
  /** The numbers of a team, shown before the document is ready (they need no model). */
  stats: (teamId: string) => string;
};

// A document written for one team, like the daily and the weekly plan. It is written for the first team as soon
// as the teams arrive, and again on a change of team; only the newest request may reach the screen.
export function useTeamDocument<Doc, Stats>(urls: TeamDocumentUrls) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setError] = useState('');
  const request = useRef(0);

  const teamList = useApi<TeamOption[]>('/api/daily/teams', {
    onLoad: (t) => t.length && generate(t[0].id),
  });
  const teams = teamList.data ?? [];
  const [chosen, setChosen] = useState('');
  const teamId = chosen || teams[0]?.id || '';

  const statsApi = useApi<Stats>(teamId ? urls.stats(teamId) : null);

  async function generate(id = teamId) {
    if (!id) return;
    const mine = ++request.current;
    setBusy(true);
    setError('');
    setDoc(null);
    try {
      const data = await api<Doc>('POST', urls.document, { teamId: id });
      if (mine === request.current) setDoc(data);
    } catch (e) {
      if (mine === request.current) setError(e.message);
    } finally {
      if (mine === request.current) setBusy(false);
    }
  }

  const pickTeam = (id: string) => {
    setChosen(id);
    generate(id);
  };

  return {
    teams,
    teamId,
    pickTeam,
    stats: statsApi.data,
    doc,
    busy,
    error: actionError || teamList.error || statsApi.error,
    regenerate: () => generate(),
  };
}

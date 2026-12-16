import DailyViz from '@/charts/DailyViz/DailyViz.tsx';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import AgentDocument from '@/components/agents/AgentDocument.tsx';
import DocActions from '@/components/agents/DocActions.tsx';
import TeamSelect from '@/components/agents/TeamSelect.tsx';
import { useTeamDocument } from '@/components/agents/useTeamDocument.ts';
import type { AgentDoc, DailyStats } from '@shared/types.ts';
import { DAILY_STEPS } from './DailyPage.store.ts';

// The morning summary for the daily stand-up. The charts need no model, so they show before the document.
export default function DailyPage() {
  const daily = useTeamDocument<AgentDoc<DailyStats>, DailyStats>({
    document: '/api/daily',
    stats: (teamId) => `/api/daily/${teamId}/stats`,
  });
  const { doc, busy } = daily;

  return (
    <section className="wide daily">
      <AgentHeader as="daily" title="מסמך דיילי">
        סיכום בוקר לפגישת הדיילי: מה בתעדוף עכשיו ומה צריך לקדם כדי לעמוד ביעדי הספרינטים.
      </AgentHeader>

      <div className="orgfilter">
        <TeamSelect
          id="dteam"
          teams={daily.teams}
          value={daily.teamId}
          disabled={busy}
          onChange={daily.pickTeam}
        />
        <button type="button" onClick={daily.regenerate} disabled={busy || !daily.teamId}>
          ↻ הפק מחדש
        </button>
        {doc && <DocActions markdown={doc.markdown} />}
      </div>

      {daily.stats && <DailyViz key={daily.teamId} stats={daily.stats} />}

      <AgentDocument
        heading="📝 מסמך הדיילי"
        as="daily"
        steps={DAILY_STEPS}
        busy={busy}
        error={daily.error}
        markdown={doc?.markdown}
      >
        {doc && (
          <div className="muted small">
            {doc.stats.team} · נתונים נכון ל-{doc.stats.date} · {doc.stats.sprint.name} (נותרו{' '}
            {doc.stats.sprint.workdaysLeft} ימי עבודה)
          </div>
        )}
      </AgentDocument>
    </section>
  );
}

import AgentHeader from '@/components/agents/AgentHeader.tsx';
import AgentDocument from '@/components/agents/AgentDocument.tsx';
import DocActions from '@/components/agents/DocActions.tsx';
import TeamSelect from '@/components/agents/TeamSelect.tsx';
import { useTeamDocument } from '@/components/agents/useTeamDocument.ts';
import { shortDate } from '@/lib/format.ts';
import type { AgentDoc, WeeklyStats } from '@shared/types.ts';
import WeekDays from './WeekDays.tsx';
import WeekLoad from './WeekLoad.tsx';
import CarriedOver from './CarriedOver.tsx';
import { WEEKLY_STEPS } from './WeeklyPage.store.ts';

// The plan for a team's coming work week. The numbers show at once; the written plan follows.
export default function WeeklyPage() {
  const weekly = useTeamDocument<AgentDoc<WeeklyStats>, WeeklyStats>({
    document: '/api/weekly',
    stats: (teamId) => `/api/weekly/${teamId}/stats`,
  });
  const { doc, busy, stats } = weekly;

  return (
    <section className="wide daily">
      <AgentHeader as="weekly" title="תכנון שבועי">
        מבט קדימה על שבוע העבודה הקרוב: מה מתוכנן, כמה זמן פנוי יש ומה צריך לסגור.
        {stats && ` שבוע ${shortDate(stats.week.from)} – ${shortDate(stats.week.to)}.`}
      </AgentHeader>

      <div className="orgfilter">
        <TeamSelect
          id="wteam"
          teams={weekly.teams}
          value={weekly.teamId}
          onChange={weekly.pickTeam}
        />
        <button type="button" onClick={weekly.regenerate} disabled={busy || !weekly.teamId}>
          ↻ הפק מחדש
        </button>
        {doc && <DocActions markdown={doc.markdown} />}
      </div>

      {stats && (
        <div className="viz">
          <WeekDays days={stats.days} />
          <WeekLoad stats={stats} />
          <CarriedOver tasks={stats.carriedOver} />
        </div>
      )}

      <AgentDocument
        heading="📝 התוכנית לשבוע"
        as="weekly"
        steps={WEEKLY_STEPS}
        busy={busy}
        error={weekly.error}
        markdown={doc?.markdown}
      />
    </section>
  );
}

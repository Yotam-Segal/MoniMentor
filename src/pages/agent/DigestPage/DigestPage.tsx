import { useState } from 'react';
import { useAction } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import { shortDate } from '@/lib/format.ts';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import AgentDocument from '@/components/agents/AgentDocument.tsx';
import DocActions from '@/components/agents/DocActions.tsx';
import type { AgentDoc, DigestStats as Stats } from '@shared/types.ts';
import DigestStats from './DigestStats.tsx';
import { DIGEST_STEPS } from './DigestPage.store.ts';

// The week in business language, for the company's management. Written on request, or on a schedule.
export default function DigestPage() {
  const [doc, setDoc] = useState<AgentDoc<Stats> | null>(null);
  const { busy, error, run } = useAction();
  const stats = doc?.stats;

  const handleGenerate = () =>
    run(async () => {
      setDoc(null);
      setDoc(await api<AgentDoc<Stats>>('POST', '/api/digest'));
    });

  return (
    <section className="wide daily">
      <AgentHeader as="digest" title="סיכום להנהלה">
        סיכום שבועי להנהלת החברה בשפה עסקית: תמצית, הישגים, סיכונים והמלצות לשבוע הבא.
        {stats && ` שבוע ${shortDate(stats.week.from)} – ${shortDate(stats.week.to)}.`}
      </AgentHeader>

      <div className="orgfilter">
        <button type="button" className={doc ? '' : 'on'} onClick={handleGenerate} disabled={busy}>
          {doc ? '↻ הפק מחדש' : '📊 הפק סיכום'}
        </button>
        {doc && <DocActions markdown={doc.markdown} />}
        <a href="#/schedules">⏰ להפקה קבועה</a>
      </div>

      <AgentDocument
        as="digest"
        steps={DIGEST_STEPS}
        busy={busy}
        error={error}
        markdown={doc?.markdown}
        above={stats && <DigestStats stats={stats} />}
      />
    </section>
  );
}

import Card from '@/components/ui/Card.tsx';
import { shortDate } from '@/lib/format.ts';
import type { Health, WeeklyStats } from '@shared/types.ts';
import { LOAD_COLUMNS } from './WeeklyPage.store.ts';

const loadHealth = (load: number): Health =>
  load > 100 ? 'at_risk' : load > 80 ? 'watch' : 'on_track';

// Each person's free time in the week against the open work of the iteration.
export default function WeekLoad({ stats }: { stats: WeeklyStats }) {
  return (
    <Card title="⚖️ זמן פנוי מול תכולה">
      <table>
        <thead>
          <tr>
            {LOAD_COLUMNS.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stats.people.map((p) => (
            <tr key={p.id}>
              <td>
                <a href={`#/schedule/${p.id}`}>{p.name}</a>
              </td>
              <td>{p.noCalendar ? 'אין גישה ליומן' : `${p.freeHours} ש׳`}</td>
              <td>{p.neededHours} ש׳</td>
              <td>
                {p.noCalendar ? (
                  '—'
                ) : (
                  <span className={`health ${loadHealth(p.load)}`}>{p.load}%</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        לפי {stats.assumptions.hoursPerPoint} שעות לנקודה, בלי להפחית עבודה שכבר נעשתה.{' '}
        {stats.sprint.name} מסתיים ב-{shortDate(stats.sprint.end)}.
      </p>
    </Card>
  );
}

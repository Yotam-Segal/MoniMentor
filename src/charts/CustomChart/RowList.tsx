import TaskLink, { linkTasks } from '@/components/projects/TaskLink.tsx';
import { shortDate } from '@/lib/format.ts';
import type { ChartData, ChartSpec } from '@shared/types.ts';
import { STATUS_HE } from '../status.ts';

type RowListProps = { spec: ChartSpec; data: ChartData };

// A list chart: tasks or commits, as a table. The server sends the first ones and the full count.
export default function RowList({ spec, data }: RowListProps) {
  const tasks = spec.source === 'tasks';
  return (
    <div className="scrollx">
      <table>
        <thead>
          <tr>
            <th>מפתח</th>
            <th>{tasks ? 'כותרת' : 'קומיט'}</th>
            <th>{tasks ? 'אחראי' : 'כותב'}</th>
            {tasks ? (
              <>
                <th>סטטוס</th>
                <th>נק׳</th>
                <th>יעד</th>
              </>
            ) : (
              <th>תאריך</th>
            )}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r) => (
            <tr key={r.hash ?? r.key}>
              <td>
                <TaskLink id={r.key} />
              </td>
              <td>{linkTasks(r.title)}</td>
              <td>{r.who}</td>
              {tasks ? (
                <>
                  <td>
                    <span className={`status ${r.status.replace(' ', '')}`}>
                      {STATUS_HE[r.status]}
                    </span>
                  </td>
                  <td>{r.points}</td>
                  <td>{r.due ? shortDate(r.due) : '—'}</td>
                </>
              ) : (
                <td>{shortDate(r.date)}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {data.count > data.rows.length && (
        <p className="muted small">
          מוצגות {data.rows.length} מתוך {data.count}.
        </p>
      )}
    </div>
  );
}

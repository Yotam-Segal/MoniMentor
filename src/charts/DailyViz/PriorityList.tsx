import Icon from '@/components/ui/Icon.tsx';
import { useState } from 'react';
import type { PrioritizedTask } from '@shared/types.ts';
import { STATUS_COLOR, STATUS_HE } from '../status.ts';
import type { TaskFilter } from './DailyViz.utils.ts';

type PriorityListProps = {
  /** All the open tasks, for the scale of the score bars. */
  tasks: PrioritizedTask[];
  /** Those the filter keeps. */
  shown: PrioritizedTask[];
  filter: TaskFilter | null;
  onClear: () => void;
};

// The open tasks by priority. A click on one shows why it is urgent, with links to it.
export default function PriorityList({ tasks, shown, filter, onClear }: PriorityListProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const maxScore = Math.max(1, ...tasks.map((t) => t.score));
  return (
    <div className="card">
      <div className="tasklisthead">
        <h2>משימות לפי עדיפות ({shown.length})</h2>
        {filter && (
          <button className="chipclear" onClick={onClear}>
            {filter.label} <Icon name="close" size={14} />
          </button>
        )}
      </div>
      <p className="muted small">
        לחיצה על גרף מסננת את הרשימה. לחיצה על משימה מציגה למה היא בעדיפות.
      </p>
      {shown.length === 0 && <p className="muted">אין משימות פתוחות באיטרציה עבור הסינון הזה.</p>}
      <ul className="plain">
        {shown.map((t) => (
          <li key={t.key}>
            <button
              className="taskrow"
              onClick={() => setOpenKey((k) => (k === t.key ? null : t.key))}
              aria-expanded={openKey === t.key}
            >
              <span
                className="status"
                style={{ background: STATUS_COLOR[t.status], color: 'var(--on-status)' }}
              >
                {STATUS_HE[t.status]}
              </span>
              <span className="tasktitle">
                <b>{t.key}</b> {t.title}
                <small className="muted">
                  {' '}
                  · {t.assignee} · {t.points} נק׳
                </small>
              </span>
              <span className="score" title={`ציון עדיפות ${t.score}`}>
                <span style={{ width: `${(t.score / maxScore) * 100}%` }} />
              </span>
            </button>
            {openKey === t.key && <TaskReasons task={t} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Why a task is urgent, and links to it, its owner and its sprint.
function TaskReasons({ task: t }: { task: PrioritizedTask }) {
  return (
    <div className="taskmore">
      {t.reasons.length ? (
        <ul>
          {t.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">אין סיבה מיוחדת – משימה רגילה באיטרציה.</p>
      )}
      <a href={`#/task/${t.key}`}>לדף המשימה</a>
      <a href={`#/person/${t.assigneeId}`}>לדף של {t.assignee}</a>
      {t.projectId && <a href={`#/project/${t.projectId}`}>לספרינט {t.project}</a>}
    </div>
  );
}

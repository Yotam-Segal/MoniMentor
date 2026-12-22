import { useState } from 'react';
import TaskLink from '@/components/projects/TaskLink.tsx';
import { compactDate as fmtDate } from '@/lib/format.ts';
import type { IdeaOptions, ISODate } from '@shared/types.ts';
import type { IdeaDraft } from './IdeaPage.store.ts';

const DAY_MS = 86400000;
const weekOf = (due: ISODate, start: ISODate) =>
  Math.max(0, Math.floor((Date.parse(due) - Date.parse(start)) / (7 * DAY_MS)));

// The work plan: shown for approval before anything is created, and kept afterwards with links to what was made.
type IdeaPlanProps = {
  draft: IdeaDraft;
  people: IdeaOptions['people'];
  worlds?: IdeaOptions['worlds'];
};

export default function IdeaPlan({ draft, people, worlds = [] }: IdeaPlanProps) {
  const [copied, setCopied] = useState('');
  const { project, sprint, created, iteration } = draft;
  const person = (id) => people.find((p) => p.id === id)?.fullName ?? id;
  const tasks = draft.tasks.map((t, i) => ({ ...t, key: created?.keys[i] }));
  const points = tasks.reduce((s, t) => s + Number(t.points), 0);
  const team = [...new Set(tasks.map((t) => t.assignee))];
  const worldNames = [
    ...draft.worldIds.map((id) => worlds.find((w) => w.id === id)?.name).filter(Boolean),
    ...(draft.newWorld.on ? [`${draft.newWorld.name} (חדש)`] : []),
  ];

  const weeks = new Map();
  for (const t of [...tasks].sort((a, b) =>
    (a.due || sprint.target).localeCompare(b.due || sprint.target)
  )) {
    const week = weekOf(t.due || sprint.target, sprint.start);
    weeks.set(week, [...(weeks.get(week) ?? []), t]);
  }

  const markdown = () =>
    [
      `# תוכנית עבודה: ${project.name}`,
      project.description,
      project.goal && `**מטרת ה-POC:** ${project.goal}`,
      `## ספרינט: ${sprint.name}`,
      `${fmtDate(sprint.start)} – ${fmtDate(sprint.target)} · אחראי: ${person(sprint.ownerId)} · ${tasks.length} משימות · ${points} נקודות`,
      sprint.description,
      ...[...weeks].flatMap(([week, list]) => [
        `### שבוע ${week + 1}`,
        list
          .map(
            (t) =>
              `- ${t.key ? `${t.key} ` : ''}${t.title} – ${person(t.assignee)}, ${t.points} נק׳${t.due ? `, עד ${fmtDate(t.due)}` : ''}${t.description ? `\n  ${t.description}` : ''}`
          )
          .join('\n'),
      ]),
      draft.questions.length &&
        `## שאלות פתוחות\n${draft.questions.map((q) => `- ${q}`).join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown());
      setCopied('הועתק');
    } catch {
      setCopied('ההעתקה נכשלה');
    }
  };

  return (
    <>
      {created && (
        <div className="card">
          <h2>התוכנית נוצרה במערכת</h2>
          <p>
            <a className="worldlink" href={`#/initiative/${created.initiativeId}`}>
              לפרויקט ←
            </a>
            <a className="worldlink" href={`#/project/${created.sprintId}`}>
              לספרינט ←
            </a>
            {[...draft.worldIds, ...(created.newWorldId ? [created.newWorldId] : [])].length >
              0 && (
              <a className="worldlink" href={`#/world/${created.newWorldId ?? draft.worldIds[0]}`}>
                לעולם התוכן ←
              </a>
            )}
          </p>
          <p className="muted small">זו התוכנית כפי שאושרה. שינויים בהמשך יופיעו בדף הספרינט.</p>
        </div>
      )}

      <div className="card">
        <h2>{project.name}</h2>
        {project.description && <p dir="auto">{project.description}</p>}
        {project.goal && (
          <p dir="auto">
            <b>מטרת ה-POC:</b> {project.goal}
          </p>
        )}
        <p className="small">
          <b>{sprint.name}</b> · {fmtDate(sprint.start)} – {fmtDate(sprint.target)} · אחראי:{' '}
          {person(sprint.ownerId)}
        </p>
        <p className="small muted">
          {tasks.length} משימות · {points} נקודות · {team.filter(Boolean).length} אנשים · איטרציה:{' '}
          <bdi>{iteration}</bdi>
          {!created && worldNames.length > 0 && <> · עולמות תוכן: {worldNames.join(', ')}</>}
        </p>
      </div>

      <div className="card">
        <h2>לוח הזמנים</h2>
        {[...weeks].map(([week, list]) => (
          <div key={week} className="planweek">
            <div className="dayhead">שבוע {week + 1}</div>
            <ul className="plain">
              {list.map((t) => (
                <li key={t.id}>
                  {t.key && (
                    <>
                      <TaskLink id={t.key} />{' '}
                    </>
                  )}
                  <bdi>{t.title}</bdi>
                  <small className="muted">
                    {' '}
                    · {t.assignee ? person(t.assignee) : 'ללא אחראי'} · {t.points} נק׳
                    {t.due && ` · עד ${fmtDate(t.due)}`}
                  </small>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="orgfilter">
          <button type="button" onClick={copy}>
            העתק את התוכנית
          </button>
          {copied && (
            <span className={copied === 'הועתק' ? 'saved confirmed' : 'err'} role="status">
              {copied}
            </span>
          )}
        </div>
      </div>

      {created && (
        <div className="card poc">
          <h2>השלב הבא: POC</h2>
          <p className="muted">
            בהמשך תוכלו ליצור כאן מוקאפ משלכם, ולהעביר אותו לבית תוכנה שיביא אותו למציאות.
          </p>
          {/* Not wired up yet. */}
          <button type="button" className="cta">
            יצירת POC
          </button>
          <small className="muted">בקרוב</small>
        </div>
      )}
    </>
  );
}

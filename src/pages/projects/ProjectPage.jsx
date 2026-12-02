import { useEffect, useState } from 'react';
import { HEALTH_LABEL, ProgressBar } from '../../components/projects/ProjectHealth.jsx';
import { TaskLink, linkTasks } from '../../components/projects/TaskLink.jsx';
import { NewTask } from '../../components/projects/TaskForms.jsx';
import { NewMockTask } from '../../components/projects/MockForms.jsx';
import Dashboard from '../../charts/Dashboard.jsx';
import LinkedInitiatives from '../../components/initiatives/LinkedInitiatives.jsx';
import ProjectWorlds from '../../components/projects/ProjectWorlds.jsx';
import { Burnup, PeopleBars, StatusBar, STATUS_HE } from '../../charts/charts.jsx';

const fmtDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });

export default function ProjectPage({ id }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0); // bumped after a change in Jira

  useEffect(() => {
    fetch(`/api/project/${id}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `שגיאה ${r.status}`);
        return d;
      })
      .then(setP)
      .catch((e) => setError(e.message));
  }, [id, version]);

  if (error) return <section className="wide"><p className="err">⚠️ {error}</p></section>;
  if (!p) return <section className="wide"><p className="muted">טוען…</p></section>;

  return (
    <section className="wide person">
      <a className="back" href="#/org" onClick={(e) => { e.preventDefault(); window.history.back(); }}>
        ← חזרה
      </a>

      <header className="projhead">
        <div>
          <h1 className="pagetitle">{p.name}</h1>
          <p className="muted">{p.description}</p>
          <div className="muted small">
            אחראי: <a href={`#/person/${p.owner.id}`}>{p.owner.fullName}</a> · שלב: {p.phase} · {fmtDate(p.start)} ← {fmtDate(p.target)}
          </div>
        </div>
        <span className={`health ${p.health}`}>{HEALTH_LABEL[p.health]}</span>
      </header>
      <p className={`healthtext ${p.health}`}>{p.healthText}</p>

      <div className="card">
        <div className="progresshead">
          <b>{p.progress}% הושלם</b>
          <span className="muted">
            {p.donePoints}/{p.totalPoints} נקודות · נותרו {p.daysLeft} ימים · צפוי כעת {p.expectedProgress}%
          </span>
        </div>
        <ProgressBar value={p.progress} expected={p.expectedProgress} />
      </div>

      <LinkedInitiatives key={`initiatives-${p.id}`} query={`sprint=${p.id}`} />

      <ProjectWorlds key={`worlds-${p.id}`} projectId={p.id} />

      <Dashboard
        key={p.id}
        url={`/api/project/${p.id}/widgets`}
        legend="גרפים שמוצגים בספרינט"
        example="נקודות פתוחות לכל עובד, מחולקות לפי סטטוס"
        version={version}
        builtins={{
          burnup: (
            <Card key="burnup" title="📈 התקדמות לאורך זמן (Burn-up)">
              <Burnup data={p.burnup} start={p.start} target={p.target} today={p.today} />
              <ul className="legend">
                <li><i style={{ background: 'var(--warn)' }} />היקף הספרינט</li>
                <li><i style={{ background: '#4cc9a0' }} />הושלם</li>
                <li><i style={{ background: 'var(--muted)' }} />קו מגמה רצוי</li>
              </ul>
            </Card>
          ),
          status: (
            <Card key="status" title="📊 התפלגות לפי סטטוס">
              <StatusBar byStatus={p.byStatus} />
            </Card>
          ),
          people: (
            <Card key="people" title="👥 האנשים בספרינט">
              <PeopleBars people={p.people} />
            </Card>
          ),
          risks: (
            <Card key="risks" title="⚠️ סיכונים וחסמים">
              {p.risks.length === 0 && <p className="muted">אין חסמים 🎉</p>}
              <ul className="plain">
                {p.risks.map((r) => (
                  <li key={r.key} className="att high">
                    <span className="badge">דחוף</span>
                    <span>
                      <TaskLink id={r.key} /> · <a href={`#/person/${r.assigneeId}`}>{r.assignee}</a>: {linkTasks(r.text)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ),
        }}
      />

      <Card title="🎫 משימות הספרינט ב-Jira">
        <NewTask project={p.id} onDone={() => setVersion((v) => v + 1)} />
        <NewMockTask project={p.id} onDone={() => setVersion((v) => v + 1)} />
        <table>
          <thead>
            <tr><th>מפתח</th><th>כותרת</th><th>אחראי</th><th>סטטוס</th><th>נק׳</th><th>איטרציה</th></tr>
          </thead>
          <tbody>
            {p.tickets.map((t) => (
              <tr key={t.key}>
                <td><TaskLink id={t.key} /></td>
                <td><a href={`#/task/${t.key}`}>{t.title}</a></td>
                <td><a href={`#/person/${t.assignee}`}>{t.assigneeName}</a></td>
                <td><span className={`status ${t.status.replace(' ', '')}`}>{STATUS_HE[t.status]}</span></td>
                <td>{t.points}</td>
                <td>{t.sprint}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {p.commits.length > 0 && (
        <Card title="💻 פעילות אחרונה ב-Git">
          <ul className="plain">
            {p.commits.map((c) => (
              <li key={c.hash} className="commit">
                <code>{c.hash}</code> {c.message}
                <small className="muted"> · {c.authorName} · {c.date} · <TaskLink id={c.ticket} /></small>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}

const Card = ({ title, children }) => (
  <div className="card">
    <h2>{title}</h2>
    {children}
  </div>
);

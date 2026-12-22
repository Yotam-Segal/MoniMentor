import DrawOnView from '@/components/ui/DrawOnView.tsx';
import Card from '@/components/ui/Card.tsx';
import Dashboard from '@/charts/Dashboard/Dashboard.tsx';
import Burnup from '@/charts/Burnup.tsx';
import PeopleBars from '@/charts/PeopleBars.tsx';
import StatusBar from '@/charts/StatusBar.tsx';
import TaskLink, { linkTasks } from '@/components/projects/TaskLink.tsx';
import type { ProjectDetail } from '@shared/types.ts';
import styles from './ProjectCharts.module.css';

type ProjectChartsProps = { project: ProjectDetail; version: number };

// The sprint's graphs: the four built in below, plus any the user added to the dashboard.
export default function ProjectCharts({ project: p, version }: ProjectChartsProps) {
  return (
    <Dashboard
      url={`/api/project/${p.id}/widgets`}
      legend="גרפים שמוצגים בספרינט"
      example="נקודות פתוחות לכל עובד, מחולקות לפי סטטוס"
      version={version}
      builtins={{
        burnup: <BurnupCard key="burnup" project={p} />,
        status: (
          <Card key="status" title="התפלגות לפי סטטוס">
            <StatusBar byStatus={p.byStatus} />
          </Card>
        ),
        people: (
          <Card key="people" title="האנשים בספרינט">
            <PeopleBars people={p.people} />
          </Card>
        ),
        risks: <RisksCard key="risks" risks={p.risks} />,
      }}
    />
  );
}

function BurnupCard({ project: p }: { project: ProjectDetail }) {
  return (
    <Card title="התקדמות לאורך זמן (Burn-up)">
      <DrawOnView>
        <Burnup data={p.burnup} start={p.start} target={p.target} today={p.today} />
      </DrawOnView>
      <ul className="legend">
        <li>
          <i className={styles.scope} />
          היקף הספרינט
        </li>
        <li>
          <i className={styles.done} />
          הושלם
        </li>
        <li>
          <i className={styles.trend} />
          קו מגמה רצוי
        </li>
      </ul>
    </Card>
  );
}

function RisksCard({ risks }: { risks: ProjectDetail['risks'] }) {
  return (
    <Card title="סיכונים וחסמים">
      {risks.length === 0 && <p className="muted">אין חסמים</p>}
      <ul className="plain">
        {risks.map((r) => (
          <li key={r.key} className="att high">
            <span className="badge">דחוף</span>
            <span>
              <TaskLink id={r.key} /> · <a href={`#/person/${r.assigneeId}`}>{r.assignee}</a>:{' '}
              {linkTasks(r.text)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

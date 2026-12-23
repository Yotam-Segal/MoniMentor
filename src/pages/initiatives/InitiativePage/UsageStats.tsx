import Card from '@/components/ui/Card.tsx';
import Stat from '@/components/ui/Stat.tsx';
import { shortDate } from '@/lib/format.ts';
import type { UsageSummary } from '@shared/types.ts';
import styles from './UsageStats.module.css';

type UsageStatsProps = { usage: UsageSummary };

const number = (value: number) => value.toLocaleString('he-IL');

// This week's use of the project's systems (Matomo), each number with what to compare it to.
export default function UsageStats({ usage }: UsageStatsProps) {
  return (
    <Card className="fullrow" title={`שימוש במערכת השבוע (מ-${shortDate(usage.from)})`}>
      <div className={`stats ${styles.numbers}`}>
        <Stat
          tone="blue"
          label={`משתמשים ייחודיים · שבוע שעבר כולו: ${number(usage.visitorsLastWeek)}`}
          value={number(usage.visitors)}
        />
        <Stat
          tone="violet"
          label={`ביקורים · אותם ימים בשבוע שעבר: ${number(usage.visitsBefore)}`}
          value={number(usage.visits)}
        />
        <Stat
          tone="cyan"
          label={`צפיות במסכים · אותם ימים: ${number(usage.pageviewsBefore)}`}
          value={number(usage.pageviews)}
        />
        <Stat
          tone="good"
          label={`פעולות של משתמשים · אותם ימים: ${number(usage.actionsBefore)}`}
          value={number(usage.actions)}
        />
      </div>
      {usage.sites > 1 && (
        <p className="muted small">מקושרים {usage.sites} אתרים: מי שנכנס לכמה מהם נספר בכל אחד.</p>
      )}
    </Card>
  );
}

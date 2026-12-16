import type { ChartData, ChartSpec } from '@shared/types.ts';
import { fmt, unitOf } from './CustomChart.utils.ts';
import Bars from './Bars.tsx';
import Donut from './Donut.tsx';
import Line from './Line.tsx';
import RowList from './RowList.tsx';

const Empty = () => <p className="muted">אין נתונים שמתאימים לגרף הזה.</p>;

// A graph added in words: one number, a line, a list, a donut or bars, by its definition.
export default function CustomChart({ spec, data }: { spec: ChartSpec; data: ChartData }) {
  if (spec.chart === 'stat') {
    return (
      <div className="bignum">
        <b>{fmt(data.value)}</b>
        <span className="muted">{unitOf(spec)}</span>
      </div>
    );
  }
  if (spec.chart === 'line')
    return data.points.length ? <Line spec={spec} points={data.points} /> : <Empty />;
  if (spec.chart === 'list')
    return data.rows.length ? <RowList spec={spec} data={data} /> : <Empty />;
  if (!data.groups.length) return <Empty />;
  return spec.chart === 'donut' ? (
    <Donut spec={spec} groups={data.groups} />
  ) : (
    <Bars spec={spec} groups={data.groups} />
  );
}

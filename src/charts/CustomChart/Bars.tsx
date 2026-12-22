import DrawOnView from '@/components/ui/DrawOnView.tsx';
import type { ChartGroup, ChartSpec } from '@shared/types.ts';
import { STATUS_COLOR } from '../status.ts';
import { SERIES } from './CustomChart.store.ts';
import { colorOf, fmt, labelOf, unitOf } from './CustomChart.utils.ts';
import DataTable from './DataTable.tsx';
import ItemName from './ItemName.tsx';

type BarsProps = { spec: ChartSpec; groups: ChartGroup[] };

// A bar per category; split bars get a legend and a table.
export default function Bars({ spec, groups }: BarsProps) {
  const max = Math.max(1, ...groups.map((g) => g.value ?? 0));
  const legend = [...new Map(groups.flatMap((g) => g.parts).map((p) => [p.key, p])).values()];
  // One measure is one colour; statuses keep the colours they have everywhere in the app.
  const single = (g: ChartGroup) => (g.status ? STATUS_COLOR[g.status] : SERIES[0]);
  return (
    <DrawOnView className="cbars">
      <small className="muted">{unitOf(spec)}</small>
      {groups.map((g) => (
        <div key={g.key} className="crow">
          <span className="cname">
            <ItemName item={g} />
          </span>
          <span className="ctrack">
            {(g.parts.length ? g.parts : [g]).map((p) => (
              <span
                key={p.key}
                style={{
                  width: `${((p.value ?? 0) / max) * 100}%`,
                  background: g.parts.length ? colorOf(p) : single(g),
                }}
                title={`${labelOf(g)}${g.parts.length ? ` · ${p.label}` : ''}: ${fmt(p.value)}`}
              />
            ))}
          </span>
          <span className="cnum">{fmt(g.value)}</span>
        </div>
      ))}
      {legend.length > 0 && (
        <>
          <ul className="legend">
            {legend.map((p) => (
              <li key={p.key}>
                <i style={{ background: colorOf(p) }} />
                {p.label}
              </li>
            ))}
          </ul>
          <DataTable
            head={['', ...legend.map((p) => p.label)]}
            rows={groups.map((g) => [
              labelOf(g),
              ...legend.map((l) => fmt(g.parts.find((p) => p.key === l.key)?.value ?? 0)),
            ])}
          />
        </>
      )}
    </DrawOnView>
  );
}

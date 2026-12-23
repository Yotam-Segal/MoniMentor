import type { ReactNode } from 'react';
import type { DashboardBoard } from '@shared/types.ts';

type GraphChooserProps = {
  legend: string;
  board: DashboardBoard;
  /** The screen's own graphs: a saved choice for one it no longer has is left out. */
  builtins?: Record<string, ReactNode>;
  busy: boolean;
  onShow: (id: string, visible: boolean) => void;
};

// Which graphs to show: the built-in ones, then the added ones.
export default function GraphChooser({
  legend,
  board,
  builtins = {},
  busy,
  onShow,
}: GraphChooserProps) {
  const graphs = [
    ...board.builtins.filter((b) => builtins[b.id] || b.spec),
    ...board.widgets.map((w) => ({ id: w.id, title: w.spec.title, visible: w.visible })),
  ];
  return (
    <div className="card addmeeting">
      <fieldset className="invitees">
        <legend>{legend}</legend>
        {graphs.map((g) => (
          <label key={g.id}>
            <input
              type="checkbox"
              checked={g.visible}
              disabled={busy}
              onChange={(e) => onShow(g.id, e.target.checked)}
            />
            {g.title}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

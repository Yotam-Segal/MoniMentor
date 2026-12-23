import { useState, type ReactNode } from 'react';
import { useApi } from '@/lib/hooks.ts';
import { api, type HttpMethod } from '@/lib/api.ts';
import { HideCardContext } from '@/components/ui/HideCardContext.ts';
import type { DashboardBoard } from '@shared/types.ts';
import AddGraphForm from './AddGraphForm.tsx';
import GraphChooser from './GraphChooser.tsx';
import Widget from './Widget.tsx';
import BuiltinChart from './BuiltinChart.tsx';

type Panel = '' | 'add' | 'choose';
type BoardBuiltin = DashboardBoard['builtins'][number];

type DashboardProps = {
  /** Where the screen's choices are saved. */
  url: string;
  /** Changes when something elsewhere on the screen changed the data behind the graphs. */
  version?: number;
  /** The screen's own graphs, by id. */
  builtins?: Record<string, ReactNode>;
  /** Show the added graphs above the built-in ones. */
  addedFirst?: boolean;
  /** The heading of the graph chooser. */
  legend?: string;
  /** An example request, shown in the add form. */
  example?: string;
};

// The graphs of a screen: the built-in ones and those added in words, with adding and choosing which to show.
export default function Dashboard({
  url,
  version,
  builtins = {},
  addedFirst,
  legend,
  example,
}: DashboardProps) {
  const {
    data: board,
    setData: setBoard,
    error: loadError,
  } = useApi<DashboardBoard>(url, { refresh: version });
  const [panel, setPanel] = useState<Panel>('');
  const [busy, setBusy] = useState(false);
  const [building, setBuilding] = useState(false); // a graph is being built
  const [actionError, setError] = useState('');
  const error = actionError || loadError;

  async function send(method: HttpMethod, path: string, body?: unknown) {
    setBusy(true);
    setError('');
    try {
      setBoard(await api<DashboardBoard>(method, url + path, body));
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const show = (id: string, visible: boolean) => send('PUT', `/${id}`, { visible });
  const toggle = (name: Panel) => () => {
    setError('');
    setPanel(panel === name ? '' : name);
  };
  const handleAdded = (next: DashboardBoard) => {
    setBoard(next);
    setPanel('');
  };
  const handleBuilding = (on: boolean) => {
    setBuilding(on);
    setBusy(on);
    if (on) setError('');
  };

  // Without the saved choices the built-in graphs are all shown.
  const shownBuiltins = board
    ? board.builtins.filter((b) => b.visible)
    : Object.keys(builtins).map((id): BoardBuiltin => ({ id, title: '', visible: true }));
  const widgets = board?.widgets ?? [];

  const added = widgets
    .filter((w) => w.visible)
    .map((w) => (
      <Widget
        key={w.id}
        widget={w}
        busy={busy}
        onHide={() => show(w.id, false)}
        onDelete={() => send('DELETE', `/${w.id}`)}
      />
    ));

  return (
    <>
      {board && (
        <div className="orgfilter calpick">
          <button
            type="button"
            disabled={building}
            className={panel === 'add' ? 'on' : ''}
            onClick={toggle('add')}
          >
            הוספת גרף
          </button>
          <button
            type="button"
            disabled={building}
            className={panel === 'choose' ? 'on' : ''}
            onClick={toggle('choose')}
          >
            בחירת גרפים
          </button>
        </div>
      )}

      {panel === 'add' && (
        <AddGraphForm
          url={url}
          example={example}
          canCreate={board.canCreate}
          busy={busy}
          onBuilding={handleBuilding}
          onError={setError}
          onAdded={handleAdded}
          onCancel={() => setPanel('')}
        />
      )}

      {panel === 'choose' && (
        <GraphChooser legend={legend} board={board} builtins={builtins} busy={busy} onShow={show} />
      )}

      {error && <p className="err">{error}</p>}

      {board && ![...board.builtins, ...board.widgets].some((g) => g.visible) && (
        <p className="muted">כל הגרפים מוסתרים. אפשר להחזיר אותם דרך „בחירת גרפים”.</p>
      )}

      <div className="grid2 dashgrid">
        {addedFirst && added}
        {shownBuiltins.map((b) => (
          <HideCardContext.Provider
            key={b.id}
            value={board && { busy, hide: () => show(b.id, false) }}
          >
            {builtins[b.id] ?? (b.spec && <BuiltinChart graph={b} />)}
          </HideCardContext.Provider>
        ))}
        {!addedFirst && added}
      </div>
    </>
  );
}

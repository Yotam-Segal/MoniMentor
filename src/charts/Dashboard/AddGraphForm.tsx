import { useState, type FormEvent } from 'react';
import type { DashboardBoard } from '@shared/types.ts';
import BuildProgress from '../BuildProgress.tsx';
import { buildGraph } from './Dashboard.utils.ts';

type AddGraphFormProps = {
  url: string;
  example: string;
  /** The model is available. */
  canCreate: boolean;
  busy: boolean;
  /** Building started or ended. */
  onBuilding: (on: boolean) => void;
  onError: (message: string) => void;
  /** The graph was saved; this is the screen with it. */
  onAdded: (board: DashboardBoard) => void;
  onCancel: () => void;
};

// A graph asked for in words. While it is built, the steps show under the form.
export default function AddGraphForm(props: AddGraphFormProps) {
  const { canCreate, busy } = props;
  const [request, setRequest] = useState('');
  const [steps, setSteps] = useState<string[] | null>(null); // not null while a graph is being built
  const building = steps !== null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    props.onBuilding(true);
    setSteps([]);
    try {
      const board = await buildGraph(props.url, request, (step) => setSteps((s) => [...s, step]));
      setRequest('');
      props.onAdded(board);
    } catch (err) {
      props.onError(err.message);
    } finally {
      setSteps(null);
      props.onBuilding(false);
    }
  };

  return (
    <form className="card connform addmeeting" onSubmit={handleSubmit}>
      <label>
        מה להציג בגרף?
        <input
          dir="auto"
          autoFocus
          maxLength={300}
          disabled={building}
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          placeholder={`למשל: ${props.example}`}
        />
      </label>
      {!canCreate && (
        <span className="err small">כדי ליצור גרפים צריך ANTHROPIC_API_KEY בקובץ .env</span>
      )}
      <div className="orgfilter">
        <button type="submit" disabled={busy || !request.trim() || !canCreate}>
          {building ? 'בונה את הגרף…' : 'בנה ושמור'}
        </button>
        <button type="button" disabled={busy} onClick={props.onCancel}>
          ביטול
        </button>
      </div>
      {building && <BuildProgress steps={steps} />}
    </form>
  );
}

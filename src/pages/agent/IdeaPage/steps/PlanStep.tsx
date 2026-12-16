import IdeaPlan from '../IdeaPlan.tsx';
import type { IdeaWizard } from '../useIdeaWizard.ts';
import Loads from './Loads.tsx';

// Step 7: the whole plan for approval, and the load it adds to each person.
export default function PlanStep({ wizard: { draft, options, capacity } }: { wizard: IdeaWizard }) {
  return (
    <>
      <IdeaPlan draft={draft} people={options.people} worlds={options.worlds} />
      <Loads tasks={draft.tasks} capacity={capacity} />
    </>
  );
}

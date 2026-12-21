import Loader from '@/components/ui/Loader.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import Card from '@/components/ui/Card.tsx';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import { useIdeaWizard } from './useIdeaWizard.ts';
import { STEPS } from './IdeaPage.store.ts';
import IdeaPlan from './IdeaPlan.tsx';
import StepsBar from './StepsBar.tsx';
import StepNav from './StepNav.tsx';
import RestartButton from './RestartButton.tsx';
import IdeaStep from './steps/IdeaStep.tsx';
import ProjectStep from './steps/ProjectStep.tsx';
import WorldsStep from './steps/WorldsStep.tsx';
import SprintStep from './steps/SprintStep.tsx';
import TasksStep from './steps/TasksStep.tsx';
import PeopleStep from './steps/PeopleStep.tsx';
import PlanStep from './steps/PlanStep.tsx';

// What each step shows, in the order of STEPS.
const STEP_VIEWS = [IdeaStep, ProjectStep, WorldsStep, SprintStep, TasksStep, PeopleStep, PlanStep];

// "צור רעיון": from an idea to a work plan, step by step. The logic is in useIdeaWizard.
export default function IdeaPage() {
  const wizard = useIdeaWizard();
  const { draft, options, busy, error } = wizard;

  const head = (
    <AgentHeader
      as="idea"
      mood={busy ? 'thinking' : draft.created ? 'done' : 'idea'}
      title="צור רעיון"
      backRef={wizard.top}
    />
  );

  if (!options) return <PageStatus error={error}>{head}</PageStatus>;

  if (draft.created) {
    return (
      <section className="wide">
        {head}
        <RestartButton wizard={wizard} />
        <IdeaPlan draft={draft} people={options.people} />
      </section>
    );
  }

  if (!options.editable) {
    return (
      <section className="wide">
        {head}
        <Card>
          <p>
            הסוכן יוצר ספרינטים ומשימות, וכרגע זה אפשרי רק בנתוני דמה. כדי להשתמש בו עברו לנתוני דמה{' '}
            <a href="#/settings/connections">בהגדרות החיבורים</a>.
          </p>
        </Card>
      </section>
    );
  }

  const StepView = STEP_VIEWS[draft.step];

  return (
    <section className="wide idea">
      {head}
      <StepsBar wizard={wizard} />
      <p className="say">{STEPS[draft.step].say}</p>
      {!options.llm && (
        <p className="err">
          ANTHROPIC_API_KEY חסר בקובץ .env, ולכן אין הצעות. אפשר למלא את השלבים ידנית.
        </p>
      )}
      {error && <p className="err">{error}</p>}
      {busy && <Loader as="idea" steps={busy} />}
      {!busy && (
        <>
          <StepView wizard={wizard} />
          <StepNav wizard={wizard} />
          <RestartButton wizard={wizard} />
        </>
      )}
    </section>
  );
}

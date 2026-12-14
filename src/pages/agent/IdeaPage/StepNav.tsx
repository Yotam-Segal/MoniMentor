import { LAST_STEP } from './IdeaPage.store.ts';
import { missing } from './IdeaPage.utils.ts';
import type { IdeaWizard } from './useIdeaWizard.ts';

// Back and forward at the bottom of a step, and what is still missing to move on.
export default function StepNav({ wizard }: { wizard: IdeaWizard }) {
  const { draft, options, go } = wizard;
  const { step } = draft;
  const problems = missing(draft);
  const problem = problems[step];

  return (
    <div className="orgfilter ideanav">
      {step > 0 && (
        <button type="button" onClick={() => go(step - 1)}>
          → הקודם
        </button>
      )}
      {step === 0 && options.llm && (
        <button
          type="button"
          className="main"
          disabled={Boolean(problem)}
          onClick={wizard.suggestProject}
        >
          ✨ בואו נבנה את זה
        </button>
      )}
      {step === 0 && (
        <button type="button" disabled={Boolean(problem)} onClick={wizard.fillManually}>
          אמלא ידנית ←
        </button>
      )}
      {step > 0 && step < LAST_STEP && (
        <button type="button" className="main" disabled={Boolean(problem)} onClick={wizard.next}>
          הבא ←
        </button>
      )}
      {step === LAST_STEP && (
        <button
          type="button"
          className="main"
          disabled={problems.some(Boolean)}
          onClick={wizard.create}
        >
          ✅ אשר וצור את התוכנית
        </button>
      )}
      {problem && <span className="muted small">{problem}</span>}
    </div>
  );
}

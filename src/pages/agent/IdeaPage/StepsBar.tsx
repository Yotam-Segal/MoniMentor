import Icon from '@/components/ui/Icon.tsx';
import { STEPS } from './IdeaPage.store.ts';
import { missing } from './IdeaPage.utils.ts';
import type { IdeaWizard } from './useIdeaWizard.ts';

// The steps at the top: done, current, and those that can be jumped to.
export default function StepsBar({ wizard: { draft, busy, go } }: { wizard: IdeaWizard }) {
  const { step } = draft;
  const problems = missing(draft);
  // Jumping ahead is only possible while everything on the way is filled in.
  const blocked = (i: number) =>
    Boolean(busy) || i > draft.reached || (i > step && problems.slice(0, i).some(Boolean));

  return (
    <ol className="steps">
      {STEPS.map((s, i) => (
        <li key={s.title}>
          <button
            type="button"
            className={i === step ? 'on' : i < step ? 'done' : ''}
            aria-current={i === step ? 'step' : undefined}
            disabled={blocked(i)}
            onClick={() => go(i)}
          >
            <span>{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
            {s.title}
          </button>
        </li>
      ))}
    </ol>
  );
}

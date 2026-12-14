import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import { readHoursPerPoint } from '@/lib/hoursPerPoint.ts';
import type {
  IdeaAssignments,
  IdeaCapacity,
  IdeaOptions,
  IdeaProjectProposal,
  IdeaTasksProposal,
} from '@shared/types.ts';
import {
  EMPTY_DRAFT,
  LAST_STEP,
  LOADING,
  PEOPLE_STEP,
  SPRINT_STEP,
  TASKS_STEP,
  type DraftTask,
  type IdeaCreated,
  type IdeaDraft,
} from './IdeaPage.store.ts';
import { addDays, loadDraft, newId, storeDraft, within } from './IdeaPage.utils.ts';

type DraftPatch = Partial<IdeaDraft> | ((d: IdeaDraft) => Partial<IdeaDraft>);
type FieldGroup = 'project' | 'sprint' | 'newWorld';

// The logic of the "צור רעיון" wizard: the draft, the steps, and the requests to the model. The page only draws it.
// The draft lives in the browser, and nothing is created in the system before the approval in the last step.
export function useIdeaWizard() {
  const [draft, setDraft] = useState(loadDraft);
  const optionsApi = useApi<IdeaOptions>('/api/idea/options');
  const options = optionsApi.data;
  const [busy, setBusy] = useState<string[] | null>(null); // the status lines of the running request
  const [actionError, setError] = useState('');

  const { step, sprint, tasks, project, newWorld } = draft;
  const set = (patch: DraftPatch) =>
    setDraft((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) }));
  // The draft is mirrored to localStorage, an outside system, so this is what an effect is for.
  useEffect(() => storeDraft(draft), [draft]);

  // Every step starts at its top: whatever moves to another step (or to the result) scrolls there.
  const top = useRef<HTMLAnchorElement>(null);
  const toTop = () => top.current?.scrollIntoView({ block: 'end' });

  // The free time of the people for the sprint's dates, needed by the last two steps only.
  const needCapacity = (step === PEOPLE_STEP || step === LAST_STEP) && !draft.created;
  const capacityApi = useApi<IdeaCapacity>(needCapacity ? '/api/idea/capacity' : null, {
    body: { start: sprint.start, target: sprint.target, hoursPerPoint: readHoursPerPoint() },
  });
  const error = actionError || optionsApi.error || capacityApi.error;

  async function run(lines: string[], fn: () => Promise<void>) {
    setBusy(lines);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  const go = (to: number) => {
    setError('');
    set((d) => ({ step: to, reached: Math.max(d.reached, to) }));
    toTop();
  };

  const worldInput = () => ({ worldIds: draft.worldIds, newWorld: newWorld.on ? newWorld : null });

  // Step 0 → 1 with the model: a project, questions, worlds and a first sprint, from the idea.
  const suggestProject = () =>
    run(LOADING.project, async () => {
      const p = await api<IdeaProjectProposal>('POST', '/api/idea/project', { idea: draft.idea });
      set((d) => ({
        project: p.project,
        questions: p.questions,
        worldIds: p.worldIds,
        suggestedWorlds: p.worldIds,
        newWorld: p.newWorld
          ? { on: true, ...p.newWorld }
          : { on: false, name: '', description: '' },
        sprint: {
          ...d.sprint,
          name: p.sprint.name,
          description: p.sprint.description,
          start: options.today,
          target: addDays(options.today, p.sprint.weeks * 7),
        },
        tasks: [],
        step: 1,
        reached: 1,
      }));
      toTop();
    });

  // Step 0 → 1 without the model: four weeks from today, to fill in by hand.
  const fillManually = () => {
    set((d) => ({
      sprint: {
        ...d.sprint,
        start: d.sprint.start || options.today,
        target: d.sprint.target || addDays(options.today, 28),
      },
      step: 1,
      reached: Math.max(d.reached, 1),
    }));
    toTop();
  };

  const suggestTasks = () =>
    run(LOADING.tasks, async () => {
      const found = await api<IdeaTasksProposal>('POST', '/api/idea/tasks', {
        idea: draft.idea,
        project,
        sprint,
        ...worldInput(),
      });
      set((d) => ({
        tasks: found.tasks.map((t) => ({ ...t, id: newId(), assignee: '', reason: '' })),
        reached: d.step,
      }));
    });

  const suggestPeople = () =>
    run(LOADING.people, async () => {
      const found = await api<IdeaAssignments>('POST', '/api/idea/assign', {
        idea: draft.idea,
        tasks,
        start: sprint.start,
        target: sprint.target,
        hoursPerPoint: readHoursPerPoint(),
        ...worldInput(),
      });
      set({
        tasks: tasks.map((t, i) => (found.assignments[i] ? { ...t, ...found.assignments[i] } : t)),
      });
    });

  // On to the next step; arriving at tasks or people with none yet asks the model for them.
  const next = () => {
    const to = step + 1;
    // Task dates follow the sprint when it was moved after they were suggested.
    if (step === SPRINT_STEP)
      set((d) => ({
        tasks: d.tasks.map((t) => ({ ...t, due: within(t.due, d.sprint.start, d.sprint.target) })),
      }));
    go(to);
    if (!options?.llm) return;
    if (to === TASKS_STEP && !tasks.length) suggestTasks();
    if (to === PEOPLE_STEP && tasks.every((t) => !t.assignee)) suggestPeople();
  };

  const create = () =>
    run(LOADING.create, async () => {
      const made = await api<IdeaCreated>('POST', '/api/idea/create', {
        idea: draft.idea,
        project,
        sprint,
        iteration: draft.iteration,
        tasks: tasks.map(({ title, description, type, points, due, assignee }) => ({
          title,
          description,
          type,
          points,
          due,
          assignee,
        })),
        ...worldInput(),
      });
      set({ created: made });
      toTop();
      optionsApi.reload();
    });

  const reset = () => {
    setDraft(EMPTY_DRAFT);
    setError('');
    toTop();
  };

  /** Binds an input to a field of the draft, e.g. `field('sprint', 'name')`. */
  const field = <G extends FieldGroup>(group: G, key: keyof IdeaDraft[G] & string) => ({
    value: draft[group][key] as string,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      set((d) => ({ [group]: { ...d[group], [key]: e.target.value } })),
  });
  const changeTask = (id: string, patch: Partial<DraftTask>) =>
    set((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  return {
    draft,
    set,
    field,
    changeTask,
    options,
    capacity: capacityApi.data,
    busy,
    error,
    top,
    go,
    next,
    suggestProject,
    fillManually,
    suggestTasks,
    suggestPeople,
    create,
    reset,
  };
}

export type IdeaWizard = ReturnType<typeof useIdeaWizard>;

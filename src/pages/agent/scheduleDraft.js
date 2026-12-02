// Carries a not-yet-saved schedule from a chat to the schedules screen, where the user completes and saves it.
let draft = null;

export const startDraft = (prompt) => {
  draft = { kind: 'custom', prompt: prompt.slice(0, 2000), name: prompt.slice(0, 40) };
  window.location.hash = '#/schedules';
};

export const takeDraft = () => {
  const value = draft;
  draft = null;
  return value;
};

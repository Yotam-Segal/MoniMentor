// Linking a project to sprints when some of them are not on screen, because another Jira is in use.
import { beforeEach, expect, test } from 'vitest';
import { MODE, projects } from '@server/core/data.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import { createInitiative, updateInitiative } from './initiatives.ts';
import { linksOf, loadInitiatives, saveInitiatives } from './store.ts';

beforeEach(startClean);

test('sprints of the Jira that is not in use stay linked', () => {
  const { id } = createInitiative({ name: 'פרויקט לבדיקה' }).initiative;
  const list = loadInitiatives();
  const item = list.find((x) => x.id === id);
  item.links = { [MODE]: { ...linksOf(item), sprints: ['other-jira'] } };
  saveInitiatives(list);

  const linked = () => linksOf(loadInitiatives().find((x) => x.id === id)).sprints;
  updateInitiative(id, { sprints: [projects[0].id] });
  expect(linked()).toEqual(['other-jira', projects[0].id]);
  updateInitiative(id, { sprints: [] });
  expect(linked()).toEqual(['other-jira']);
  return expectRefusal(() => updateInitiative(id, { sprints: ['nowhere'] }), 'ספרינט לא נמצא');
});

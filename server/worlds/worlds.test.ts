// The content worlds: their names, files and links, and what the agents read from them.
import { existsSync } from 'node:fs';
import { beforeEach, expect, test } from 'vitest';
import { setMode } from '@server/core/data.ts';
import { createInitiative, updateInitiative } from '@server/initiatives/initiatives.ts';
import { expectRefusal, startClean } from '@server/testing.ts';
import {
  CONTEXT_CHARS,
  addFile,
  createWorld,
  deleteFile,
  fileDownload,
  projectWorlds,
  setProjectWorld,
  updateWorld,
  worldContext,
  worldPage,
} from './worlds.ts';

const newWorld = (): string => createWorld({ name: 'בנקאות' }).world.id;

beforeEach(startClean);

test('a name is needed, and is used once', async () => {
  const id = newWorld();
  await expectRefusal(() => createWorld({ name: ' ' }), 'שם העולם');
  await expectRefusal(() => createWorld({ name: ' בנקאות ' }), 'כבר יש');
  // Saving a world under its own name is not a duplicate.
  expect(updateWorld(id, { name: 'בנקאות' }).world.name).toBe('בנקאות');
  await expectRefusal(() => worldPage('zz'), 'לא נמצא', 404);
});

test('only the fields that are sent change', () => {
  const id = newWorld();
  updateWorld(id, { description: 'רקע' });
  const { world } = updateWorld(id, { name: 'ביטוח' });
  expect(world).toMatchObject({ name: 'ביטוח', description: 'רקע' });
});

test('a file is stored under its plain name, and deleted from the disk', async () => {
  const id = newWorld();
  const { world } = await addFile(id, '../../etc/notes.txt', Buffer.from('שלום'));
  expect(world.files).toMatchObject([{ name: 'notes.txt', chars: 4 }]);
  const { path } = fileDownload(id, world.files[0].id);
  expect(existsSync(path)).toBe(true);
  deleteFile(id, world.files[0].id);
  expect(existsSync(path)).toBe(false);
});

test('an empty, unknown or broken file is refused', async () => {
  const id = newWorld();
  await expectRefusal(() => addFile(id, 'a.txt', Buffer.alloc(0)), 'ריק');
  await expectRefusal(() => addFile(id, 'a.exe', Buffer.from('x')), 'לא נתמך');
  await expectRefusal(() => addFile(id, 'a.txt', Buffer.from([65, 0, 66])), 'לא קובץ טקסט');
  await expectRefusal(() => addFile(id, 'a.docx', Buffer.from('x')), 'Word');
  expect(worldPage(id).world.files).toEqual([]);
});

test('an agent reads a world only for the sprints it is linked to', () => {
  const id = newWorld();
  updateWorld(id, { description: 'כללי ציות' });
  expect(worldContext()).toBe('');
  setProjectWorld('mvp', id, true);
  expect(worldContext(['mvp'])).toContain('כללי ציות');
  expect(worldContext(['dash'])).toBe('');
  setProjectWorld('mvp', id, false);
  expect(worldContext(['mvp'])).toBe('');
});

test('a world also reaches a sprint through a user project that holds both', () => {
  const id = newWorld();
  const { initiative } = createInitiative({ name: 'השקה' });
  updateInitiative(initiative.id, { worlds: [id], sprints: ['mvp'] });
  expect(worldContext(['mvp'])).toContain('בנקאות');
  expect(projectWorlds('mvp')).toMatchObject([{ id, linked: false, via: [{ name: 'השקה' }] }]);
});

test('the links of the mock data do not show on real data', () => {
  const id = newWorld();
  const linkedSprints = () => worldPage(id).world.projects.map((p) => p.id);
  setProjectWorld('mvp', id, true);
  setMode('live');
  expect(linkedSprints()).toEqual([]);
  setMode('mock');
  expect(linkedSprints()).toEqual(['mvp']);
});

test('long files share the space, and a short one next to them is read whole', async () => {
  const id = newWorld();
  setProjectWorld('mvp', id, true);
  await addFile(id, 'long.txt', Buffer.from('ק'.repeat(CONTEXT_CHARS * 2)));
  await addFile(id, 'longer.txt', Buffer.from('ט'.repeat(CONTEXT_CHARS * 3)));
  await addFile(id, 'short.txt', Buffer.from('סוף הקובץ הקצר'));
  const context = worldContext(['mvp']);
  expect(context).toContain('סוף הקובץ הקצר');
  expect(context).toContain('[…נקטע]');
  expect(context.length).toBeLessThan(CONTEXT_CHARS + 1000);
  const shown = (letter: string) => context.split(letter).length - 1;
  expect(shown('ק')).toBeGreaterThan(CONTEXT_CHARS * 0.45);
  expect(shown('ט')).toBeGreaterThan(CONTEXT_CHARS * 0.45);
});

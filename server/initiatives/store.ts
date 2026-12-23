// Where the user's projects are saved. Apart from initiatives.ts, because the content worlds read it too.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODE } from '@server/core/data.ts';
import { writeFileSafe } from '@server/core/files.ts';

// Saved apart from the seed data (git-ignored), like the other edits made in the UI.
const file = () =>
  process.env.INITIATIVES_FILE ||
  fileURLToPath(new URL('../data/initiatives.local.json', import.meta.url));
export const loadInitiatives = () =>
  existsSync(file()) ? JSON.parse(readFileSync(file(), 'utf8')) : [];
export const saveInitiatives = (list) => writeFileSafe(file(), JSON.stringify(list, null, 2));

// Mock and real sprints, repositories and sites are different things, so each data mode keeps its own links.
export const linksOf = (item) => ({ sprints: [], repos: [], sites: [], ...item.links?.[MODE] });

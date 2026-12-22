// Shared helpers for the tests: a clean start on the mock data, and checking that a rule refuses.
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';
import { reload } from '@server/core/data.ts';
import { AppError } from '@server/core/errors.ts';

/** Drops everything the tests saved and reads the mock data again. */
export function startClean(): void {
  const folder = process.env.TEST_FOLDER;
  if (!folder) throw new Error('testing.setup.ts did not run');
  for (const entry of readdirSync(folder)) rmSync(join(folder, entry), { recursive: true });
  reload();
}

/** Expects an AppError whose message holds `message`, with this status. */
export async function expectRefusal(
  action: () => unknown,
  message: string,
  status = 400
): Promise<void> {
  const error = await Promise.resolve()
    .then(action)
    .then(
      () => null,
      (reason: unknown) => reason
    );
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).message).toContain(message);
  expect((error as AppError).status).toBe(status);
}

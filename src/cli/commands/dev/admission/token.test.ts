/** A project's token (token.ts): made once, kept for the project, the user's alone to read. */

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { tempProject } from '../../../../../test/project.test-kit.ts';
import { projectToken } from './token.ts';

const tokenShape = /^[\w-]{32}$/u;

it('is made once per project and read back at every later run', () => {
  const kept = join(tempProject(), 'kept', 'dev');
  const [first, second] = [tempProject(), tempProject()];
  const token = projectToken(first, kept);
  expect(token).toMatch(tokenShape);
  expect(projectToken(first, kept)).toBe(token);
  expect(projectToken(second, kept)).not.toBe(token);
  expect(readdirSync(kept)).toHaveLength(2);
});

it('is kept in a file only its user reads', () => {
  const kept = join(tempProject(), 'dev');
  projectToken(tempProject(), kept);
  const [file = ''] = readdirSync(kept);
  expect(statSync(join(kept, file)).mode % 0o1000).toBe(0o600);
  expect(statSync(kept).mode % 0o1000).toBe(0o700);
});

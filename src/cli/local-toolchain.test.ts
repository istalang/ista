/**
 * `ista` hands its command line to the toolchain a project installed for itself: the nearest one
 * above the working directory, unless that is the toolchain running.
 */

import { mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject as project } from '../../test/project.test-kit.ts';
import { toolchainFile } from '../project/toolchain/toolchain-files.ts';
import { localToolchain } from './local-toolchain.ts';

const installed = 'node_modules/@istalang/ista';
const manifest = JSON.stringify({ name: '@istalang/ista', bin: { ista: 'bin/ista.js' } });

describe('localToolchain', () => {
  it('is the nearest install above the folder', () => {
    const root = project({
      [`${installed}/package.json`]: manifest,
      [`app/${installed}/package.json`]: manifest,
      'app/src/a.ista': '',
      'other/a.ista': '',
    });
    expect(localToolchain(join(root, 'app/src'))).toBe(join(root, 'app', installed, 'bin/ista.js'));
    expect(localToolchain(join(root, 'other'))).toBe(join(root, installed, 'bin/ista.js'));
  });

  it('is none where the project installed none, or the running toolchain itself', () => {
    const root = project({ 'a.ista': '' });
    expect(localToolchain(root)).toBeUndefined();
    mkdirSync(join(root, 'node_modules/@istalang'), { recursive: true });
    symlinkSync(toolchainFile('.'), join(root, installed));
    expect(localToolchain(root)).toBeUndefined();
  });
});

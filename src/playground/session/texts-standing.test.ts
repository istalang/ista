/**
 * How a session says its texts stand against the build in use (builds.ts, `TextsStanding`), as a
 * shell tells them: read of a workspace with nothing built (`textsOfProgram`), beside the builds
 * the same workspace is asked for.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { projectModuleId } from '../../compiler/program/module-ids.ts';
import { memoryWorkspace } from '../../editor/lsp/memory-workspace.test-kit.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { type ProgramAsked, ProgramBuilds, textsOfProgram } from '../build/program-builds.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { sessionTest } from './session.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

afterEach(() => tested?.close());

const main = projectModuleId('main');
const returning = (what: string) => program(`live async fn main() -> Int: ${what}`);
const errorsOf = (diagnostics: readonly { readonly severity: string }[]) =>
  diagnostics.filter(({ severity }) => severity === 'error').length;

/** A session and a shell's builds over one workspace, whose `main` is written as an editor writes it. */
function shell(text: string, others: Readonly<Record<string, string>> = {}) {
  const workspace = memoryWorkspace({ ...others, main: text });
  const builds = new ProgramBuilds(testSideRunner);
  const asked: ProgramAsked = { workspace, entry: main, hosts: [] };
  tested = sessionTest();
  const { session, view } = tested;
  const standing = () => view.get().build;
  return {
    session,
    standing,
    /** Writes `main` and tells the session how the texts stand, as a shell does at a change. */
    edited: (now: string) => {
      workspace.write(main, now);
      session.textsRead(textsOfProgram(asked));
      return standing();
    },
    /** Builds the texts as they stand, as the `build` command does; whether anything was made. */
    built: async () => {
      const make = builds.pending(asked);
      if (make !== undefined) {
        await session.building(make);
      }
      return make !== undefined;
    },
  };
}

describe('the texts beside the build in use', () => {
  it('are its own once built, and ahead of it once edited, with nothing built of the edit', async () => {
    const { edited, built, standing } = shell(returning('1'));
    await built();
    expect(standing()).toMatchObject({ taken: { number: 1 }, texts: 'built', changed: [] });
    expect(edited(returning('2'))).toMatchObject({
      taken: { number: 1 },
      latest: 1,
      texts: 'ahead',
      changed: ['main.ista'],
    });
  });

  it('are built again once put back, with no build made', async () => {
    const { edited, built } = shell(returning('1'));
    await built();
    edited(returning('2'));
    expect(edited(returning('1'))).toMatchObject({ latest: 1, texts: 'built', changed: [] });
  });

  it('are said failed only while they are the texts the failed attempt was of', async () => {
    const { edited, built, standing } = shell(returning('1'));
    await built();
    edited(returning('"no"'));
    await built();
    expect(standing()).toMatchObject({ taken: { number: 1 }, latest: 2, texts: 'failed' });
    expect(errorsOf(standing()?.diagnostics ?? [])).toBe(1);
    // Another text: no build of it was tried, though the last attempt's errors are all there are.
    expect(edited(returning('3'))).toMatchObject({ texts: 'ahead' });
    expect(edited(returning('"no"'))).toMatchObject({ texts: 'failed' });
  });

  it('show the errors of the build in use, none, once a failed text is put back', async () => {
    const { edited, built } = shell(returning('1'));
    await built();
    edited(returning('"no"'));
    await built();
    const back = edited(returning('1'));
    expect(back).toMatchObject({ taken: { number: 1 }, latest: 2, texts: 'built', changed: [] });
    expect(errorsOf(back?.diagnostics ?? [])).toBe(0);
  });

  it('forget a failed attempt once put back: a later edit has none of its errors', async () => {
    const { edited, built } = shell(returning('1'));
    await built();
    edited(returning('"no"'));
    await built();
    edited(returning('1'));
    const later = edited(returning('3'));
    expect(later).toMatchObject({ taken: { number: 1 }, texts: 'ahead', changed: ['main.ista'] });
    expect(errorsOf(later?.diagnostics ?? [])).toBe(0);
    // The attempt is gone with its errors: its text typed again is one no build was tried of.
    expect(edited(returning('"no"'))).toMatchObject({ texts: 'ahead', diagnostics: [] });
  });

  it('take the build of an edit when it is asked for, and are its own then', async () => {
    const { edited, built, standing } = shell(returning('1'));
    await built();
    edited(returning('2'));
    expect(await built()).toBe(true);
    expect(standing()).toMatchObject({ taken: { number: 2 }, texts: 'built', changed: [] });
    // Back to the first build's text: it is no more the one in use.
    expect(edited(returning('1'))).toMatchObject({ texts: 'ahead', changed: ['main.ista'] });
  });

  it('fail with no build in use, and are ahead of none before any attempt', async () => {
    const { edited, built, standing } = shell(returning('"no"'));
    await built();
    expect(standing()).toMatchObject({ taken: undefined, texts: 'failed' });
    expect(edited(returning('1'))).toMatchObject({ taken: undefined, texts: 'ahead' });
  });

  it('name each file whose text is another than the build read, one it imports since among them', async () => {
    const { edited, built, standing } = shell(returning('1'), { prices: 'const price = 4\n' });
    await built();
    expect(standing()?.changed).toEqual([]);
    const importing = program("from './prices' import price", 'live async fn main() -> Int: price');
    expect(edited(importing)?.changed).toEqual(['main.ista']);
  });
});

describe('a build asked for', () => {
  const asking = () => {
    const workspace = memoryWorkspace({ main: returning('1') });
    const builds = new ProgramBuilds(testSideRunner);
    const asked: ProgramAsked = { workspace, entry: main, hosts: [] };
    return { workspace, builds, asked };
  };

  it('is asked for again where it was never made: only a build made is the last', () => {
    const { builds, asked } = asking();
    expect(builds.pending(asked)).toBeDefined();
    expect(builds.pending(asked)?.().kind).toBe('built');
    expect(builds.pending(asked)).toBeUndefined();
  });

  it('shows a source as the build read it, whatever the texts became since', () => {
    const { workspace, builds, asked } = asking();
    builds.pending(asked)?.();
    workspace.write(main, returning('2'));
    textsOfProgram(asked);
    expect(builds.source({ file: 'main.ista', of: 'inUse' }).text).toBe(returning('1'));
    builds.pending(asked)?.();
    expect(builds.source({ file: 'main.ista', of: 'inUse' }).text).toBe(returning('2'));
  });

  it('fails, told by why, where no program is found, and is no build to make twice', () => {
    const { builds } = asking();
    const none = { none: 'The package names no program.' };
    expect(textsOfProgram(none)).toEqual({ told: none.none, digests: new Map() });
    expect(builds.pending(none)?.()).toMatchObject({ kind: 'failed', told: none.none });
    expect(builds.pending(none)).toBeUndefined();
  });
});

describe('reading how the texts stand', () => {
  it('builds nothing and keeps nothing: the build of them is still to make', () => {
    const workspace = memoryWorkspace({ main: returning('1') });
    const builds = new ProgramBuilds(testSideRunner);
    const asked: ProgramAsked = { workspace, entry: main, hosts: [] };
    const read = textsOfProgram(asked);
    expect(textsOfProgram(asked)).toEqual(read);
    const build = builds.pending(asked)?.();
    // Told as the reading was: a session sets the two side by side.
    expect(build?.told).toBe(read.told);
    expect(builds.pending(asked)).toBeUndefined();
    workspace.write(main, returning('2'));
    expect(textsOfProgram(asked).told).not.toBe(read.told);
    expect(textsOfProgram(asked).digests.get('main.ista')).not.toBe(read.digests.get('main.ista'));
  });
});

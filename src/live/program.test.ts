/**
 * Which function a start names (program.ts): `main` only where the start names none. A host
 * handing the key of a function its build lacks hands `undefined`, which names no function, so it
 * is refused as an unknown key, never taken for `main`.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../test/main-programs.test-kit.ts';
import { embeddedOf } from '../codegen/build/built-module.ts';
import { compiledEncoded } from '../compiler/compile.test-kit.ts';
import { lines } from '../compiler/parser/parse.test-kit.ts';
import { ManualClock } from '../runtime/clock.ts';
import { compiledInProcess } from '../runtime/run/compiled/in-process.ts';
import { testRuntime } from '../runtime/runtime.test-kit.ts';
import { type LiveStart, program } from './program.ts';

const { definition } = compiledEncoded(
  lines('live async fn main() -> Int: 1', 'live async fn other(n: Int) -> Int: n'),
);
const built = program(embeddedOf(definition), compiledInProcess(definition));

/** How a start of `built` ends: its outcome's text, or the refusal's message. */
async function ended(start?: LiveStart): Promise<string> {
  try {
    const end = await built.start(start);
    return end.kind === 'finished' ? (end.encoded?.text ?? 'unencoded') : end.kind;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

const refusal =
  "A start's 'function' is undefined, which names no function of the program. Leave it out to start 'main'.";

describe('the function a start names', () => {
  it('is main where the start names none', async () => {
    expect(await ended()).toBe('1');
    expect(await ended({})).toBe('1');
  });

  it('is the one its key names', async () => {
    expect(await ended({ function: '/pkg/main.other(Int)', arguments: [7] })).toBe('7');
  });

  it.each([[[]], [[7]]])(
    'is none for a key that is undefined, with arguments %j',
    async (given) => {
      // What a host's own `slots.newer` gives when its build lacks that slot.
      const start = { function: undefined, arguments: given } as unknown as LiveStart;
      expect(await ended(start)).toBe(refusal);
    },
  );

  it("is none for a key that is undefined in a start of a host's runtime either", async () => {
    const deployed = testRuntime().runtime.deploy(built.compiled);
    const request = { function: undefined } as unknown as { function: string };
    await expect(deployed.start('run', request)).rejects.toThrow(refusal);
    await expect(deployed.start('run')).resolves.toMatchObject({ state: { kind: 'finished' } });
  });
});

// A start's fields travel to the runtime under their own names, so one renamed on the way is lost
// without a type error: every field of `LiveStart` is optional.
describe('what else a start names', () => {
  const { definition: named } = compiledEncoded(
    lines(runtimeImport, 'live async fn main() -> String: runtime.id()'),
  );
  const starting = program(embeddedOf(named), compiledInProcess(named));

  it.each([
    [undefined, '"run"'],
    [{ name: undefined } as unknown as LiveStart, '"run"'],
    [{ name: 'nightly' }, '"nightly"'],
  ])("is the run's name, in the start %j", async (start, id) => {
    await expect(starting.start(start)).resolves.toMatchObject({ encoded: { text: id } });
  });

  it("is its budget, which the run's fuel is held to", async () => {
    expect(await ended({ budget: { fuel: 0 } })).toBe('failed');
  });
});

// §17.1: a runtime tells its host of a panic no call heard; a built program's host reads it off
// the run's end, whether the run finished or failed (§12).
describe('a panic no call of the run heard', () => {
  it.each([
    ['finishes', '0', 'finished'],
    ['panics itself', 'panic("main")', 'failed'],
  ])('is told with the end of a run that %s', async (_, last, kind) => {
    const { definition: dropping } = compiledEncoded(
      lines(
        runtimeImport,
        "from '/std/time' import * as time",
        'ista async fn bad() -> Int:',
        '  await time.delay(5ms)',
        '  panic("bad")',
        'live async fn main() -> Int:',
        '  const rt = await runtime.Runtime.open(runtime.hostStore())',
        '  const pending = rt.call("o1") bad()',
        '  drop pending',
        '  await time.delay(20ms)',
        `  ${last}`,
      ),
    );
    const starting = program(embeddedOf(dropping), compiledInProcess(dropping));
    const end = await starting.start({ clock: new ManualClock() });
    expect(end.kind).toBe(kind);
    expect(end.panics).toEqual([
      { instance: 'o1', message: 'bad', trace: expect.stringContaining('bad') },
    ]);
  });
});

// A start option of the runtime's is no field of a start, so a caller without types reaches none:
// under `crashEveryAwait` the segment before the commit would run twice, and note twice.
describe('what a start does not name', () => {
  const { definition: noting } = compiledEncoded(
    lines(
      runtimeImport,
      'extern fn note(text: String) -> Int',
      'ista async fn work() -> Int:',
      '  const n = note("a")',
      '  await runtime.commit()',
      '  n',
      'live async fn main() -> Int: await runtime.run("k") work()',
    ),
  );
  const starting = program(embeddedOf(noting), compiledInProcess(noting));

  it('is not passed on to the run', async () => {
    const notes: string[] = [];
    const externs = { '/pkg/main.note(String)': (text: string) => BigInt(notes.push(text)) };
    const start = { externs, crashEveryAwait: true } as LiveStart;
    await expect(starting.start(start)).resolves.toMatchObject({ encoded: { text: '1' } });
    expect(notes).toEqual(['a']);
  });
});

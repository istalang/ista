/**
 * Budgets (§14, *Budgets*): a step over its fuel panics where its code stands, at the same point on
 * every run and every retry, and a panicked segment commits nothing; loops, recursion and natives'
 * walks all spend, and so does what a step builds or copies, so it keeps no more than it spent; a
 * snapshot over its cap panics the commit; and a program within its budget
 * behaves as it does with none.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { encodedLines } from '../../compiler/compile.test-kit.ts';
import { outOfFuelMessage } from '../../foundation/language/failures/failure-messages.ts';
import { Refusal } from '../refusal.ts';
import { startToEnd, testRuntime } from '../runtime.test-kit.ts';
import type { Budget } from './binding/index.ts';
import { snapshotFormat } from './instances/snapshot/format.ts';

/** `main` calling `bump`, then `spin`, in the context "c": `spin` changes the count, then loops on. */
const spinning = encodedLines(
  runtimeImport,
  'ista const count = new Shared<Int>{value: 0}',
  'ista fn bump() -> Int:',
  '  count->value += 1',
  '  count->value',
  'ista fn spin() -> Int:',
  '  count->value += 100',
  '  let n = 0',
  '  while n >= 0:',
  '    n += 1',
  '  n',
  'live async fn main() -> Int:',
  '  const rt = await runtime.Runtime.open(runtime.hostStore())',
  '  _ = await rt.call("c") bump()',
  '  match await rt.call("c") spin():',
  '    case Ok(v): v',
  '    case Err(_): -1',
);

/**
 * `work` counting to `loops` in a loop, summing to `depth` by recursion, and measuring `text`, the
 * host's, which `length`, a native, walks.
 */
const working = encodedLines(
  "from '/std/strings' import * as strings",
  "from '/std/log' import * as log",
  "from '/std/json' import Json",
  'fn sum(n: Int) -> Int:',
  '  if n == 0: 0 else: n + sum(n - 1)',
  'live async fn work(loops: Int, depth: Int, text: String) -> Int:',
  '  let counted = 0',
  '  while counted < loops:',
  '    counted += 1',
  '  counted + sum(depth) + text.length()',
  'live async fn repeated(count: Int) -> Int:',
  '  strings.repeat("x", count).utf16Length()',
  'struct Pair { first: Int, second: Array<Int> }',
  // Twice as long each turn, by a spread.
  'live async fn doubled(turns: Int) -> Int:',
  '  let parts = [1]',
  '  for _ in 0..turns: parts = [...parts, ...parts]',
  '  parts.length()',
  // Three values built each turn, of five parts in all, none kept past the next.
  'live async fn built(turns: Int) -> Int:',
  '  let last = [Pair{first: 0, second: []}]',
  '  let n = 0',
  '  while n < turns:',
  '    last = [Pair{first: n, second: [n]}]',
  '    n += 1',
  '  last.length()',
  // `built`, of a literal with nothing to compute, which is one constant read anew each turn.
  'live async fn written(turns: Int) -> Int:',
  '  let last = [Pair{first: 0, second: []}]',
  '  let n = 0',
  '  while n < turns:',
  '    last = [Pair{first: 7, second: [7]}]',
  '    n += 1',
  '  last.length()',
  'live async fn logged(text: String):',
  '  log.info("note", text)',
  // Fields whose parts are shared, a tree of 2^n leaves built in n steps.
  'live async fn loggedShared(n: Int):',
  '  let shared: Json = 1',
  '  for _ in 0..n: shared = [shared, clone(shared)]',
  '  log.info("note", shared)',
  'live async fn main(): return',
);

/** `fill` filling the context it is called into with `n` items, which `fillIn` calls from live code. */
const filling = encodedLines(
  runtimeImport,
  'ista const items = new Shared<Array<Int>>{value: []}',
  'ista async fn fill(n: Int) -> Int:',
  '  for i in 0..n: items->value.push(i)',
  '  await runtime.commit()',
  '  items->value.length()',
  'live async fn fillIn(key: String, n: Int) -> Int:',
  '  const rt = await runtime.Runtime.open(runtime.hostStore())',
  '  match await rt.call(key) fill(n):',
  '    case Ok(v): v',
  '    case Err(_): -1',
  'live async fn main(): return',
);

/** A host's call of `fill(n)` into a context it makes. */
const fillCall = (n: number) => ({
  id: 'f',
  start: '/pkg/main.fill(Int)',
  arguments: [n],
  create: true,
});

/** What `working` does: loops, recursion depth, the text it measures. */
type Work = readonly [loops: number, depth: number, text: string];

/** How `working` ends doing `work` under `budget`. */
async function ended(work: Work, budget?: Budget) {
  return await startToEnd(testRuntime(budget === undefined ? {} : { budget }), working, {
    function: '/pkg/main.work(Int, Int, String)',
    arguments: [...work],
  });
}

describe('a budget', () => {
  it("panics a context's segment where its loop stands, commits nothing of it, and panics alike on retry", async () => {
    const test = testRuntime({ budget: { fuel: 10_000 } });
    await test.runtime.deploy(spinning).start('main', {});
    const panicked = test.runtime.inspect('c').state;
    expect(panicked).toMatchObject({ kind: 'panicked', message: outOfFuelMessage });
    const [before, after] = test.store.commits.slice(-2).map((text) => snapshotFormat.read(text));
    expect({ ...after, status: before?.status }).toEqual(before);
    const retried = await test.runtime.retry('c');
    expect(retried.state).toEqual(panicked);
  });

  it('panics a live run over its fuel, which finishes without one', async () => {
    expect(await ended([10_000, 0, ''])).toMatchObject({ kind: 'finished' });
    expect(await ended([10_000, 0, ''], { fuel: 1000 })).toMatchObject({
      kind: 'panicked',
      message: outOfFuelMessage,
      trace: expect.stringContaining('/pkg/main:8:'),
    });
  });

  it('charges recursion per call', async () => {
    expect(await ended([0, 300, ''], { fuel: 1000 })).toMatchObject({ kind: 'finished' });
    expect(await ended([0, 2000, ''], { fuel: 1000 })).toMatchObject({
      kind: 'panicked',
      message: outOfFuelMessage,
      trace: expect.stringContaining('/pkg/main.sum'),
    });
  });

  it('charges a native per element it walks', async () => {
    const text = 'x'.repeat(100_000);
    expect(await ended([0, 0, text], { fuel: 50_000 })).toMatchObject({
      kind: 'panicked',
      message: outOfFuelMessage,
    });
    expect(await ended([0, 0, text], { fuel: 200_000 })).toMatchObject({ kind: 'finished' });
  });

  it.each([
    ['a spread per item it copies', 'doubled', 8, 20],
    ['a value per part it builds', 'built', 100, 2000],
  ])('charges %s', async (_what, name, within, past) => {
    const ending = (turns: number) =>
      startToEnd(testRuntime({ budget: { fuel: 10_000 } }), working, {
        function: `/pkg/main.${name}(Int)`,
        arguments: [turns],
      });
    expect(await ending(within)).toMatchObject({ kind: 'finished' });
    expect(await ending(past)).toMatchObject({ kind: 'panicked', message: outOfFuelMessage });
  });

  it('charges a literal with nothing to compute what building it part by part costs', async () => {
    const finishes = async (name: string, count: number) =>
      (
        await startToEnd(testRuntime({ budget: { fuel: 10_000 } }), working, {
          function: `/pkg/main.${name}(Int)`,
          arguments: [count],
        })
      ).kind === 'finished';
    // A unit more a turn moves the turn the fuel runs out at by more than one of these steps.
    const turns = Array.from({ length: 96 }, (_, at) => 100 + at * 20);
    const finishing = async (name: string) =>
      (await Promise.all(turns.map((each) => finishes(name, each)))).filter(Boolean).length;
    expect(await finishing('written')).toBe(await finishing('built'));
  });

  it.each([
    ['fieldless variants', (last: string) => `colours([Red, Green, ${last}])`, 'Blue', 'c'],
    ['fieldless structs', (last: string) => `nils([Nil, Nil, ${last}])`, 'Nil', 'n'],
    ['structs holding one', (last: string) => `boxes([Box{c: Red}, Box{c: ${last}}])`, 'Blue', 'c'],
  ])(
    'charges a literal of %s what one beside a computed part costs',
    async (_what, body, written, computed) => {
      const source = encodedLines(
        'enum Colour { Red, Green, Blue }',
        'struct Nil {}',
        'struct Box { c: Colour }',
        'fn colours(a: Array<Colour>) -> Int: 0',
        'fn nils(a: Array<Nil>) -> Int: 0',
        'fn boxes(a: Array<Box>) -> Int: 0',
        ...[written, computed].flatMap((last) => [
          `live async fn ${last === written ? 'written' : 'computed'}() -> Int:`,
          '  const c = Blue',
          '  const n = Nil',
          `  ${body(last)}`,
        ]),
        'live async fn main(): return',
      );
      const least = async (name: string) => {
        const ends = await Promise.all(
          Array.from({ length: 120 }, (_, fuel) =>
            startToEnd(testRuntime({ budget: { fuel } }), source, {
              function: `/pkg/main.${name}()`,
              arguments: [],
            }),
          ),
        );
        return ends.findIndex((end) => end.kind === 'finished');
      };
      expect(await least('written')).toBeGreaterThan(0);
      expect(await least('written')).toBe(await least('computed'));
    },
  );

  it("charges a log record by its fields' size", async () => {
    const logged = (text: string) =>
      startToEnd(testRuntime({ budget: { fuel: 50_000 } }), working, {
        function: '/pkg/main.logged(String)',
        arguments: [text],
      });
    expect(await logged('x'.repeat(1000))).toMatchObject({ kind: 'finished' });
    expect(await logged('x'.repeat(100_000))).toMatchObject({
      kind: 'panicked',
      message: outOfFuelMessage,
    });
    const shared = await startToEnd(testRuntime({ budget: { fuel: 50_000 } }), working, {
      function: '/pkg/main.loggedShared(Int)',
      arguments: [60],
    });
    expect(shared).toMatchObject({ kind: 'panicked', message: outOfFuelMessage });
  });

  it('charges joining strings by what it makes, so a doubling repeat runs out', async () => {
    const repeated = (count: number, budget?: Budget) =>
      startToEnd(testRuntime(budget === undefined ? {} : { budget }), working, {
        function: '/pkg/main.repeated(Int)',
        arguments: [count],
      });
    expect(await repeated(1000, { fuel: 100_000 })).toMatchObject({ kind: 'finished' });
    expect(await repeated(5_000_000, { fuel: 100_000 })).toMatchObject({
      kind: 'panicked',
      message: outOfFuelMessage,
      trace: expect.stringContaining('/std/strings.repeat'),
    });
  });

  it('charges `==` per part it compares', async () => {
    const comparing = encodedLines(
      'live async fn same(n: Int) -> Bool:',
      '  let xs: Array<Int> = []',
      '  for i in 0..n: xs.push(i)',
      '  let ys = clone(xs)',
      '  ys.push(0)',
      '  let equal = true',
      '  for _ in 0..10: equal = xs == ys',
      '  equal',
      'live async fn main(): return',
    );
    const compare = (budget: Budget) =>
      startToEnd(testRuntime({ budget }), comparing, {
        function: '/pkg/main.same(Int)',
        arguments: [10_000],
      });
    expect(await compare({ fuel: 400_000 })).toMatchObject({ kind: 'finished', outcome: 'false' });
    expect(await compare({ fuel: 60_000 })).toMatchObject({
      kind: 'panicked',
      message: outOfFuelMessage,
    });
  });

  it('leaves a program within it behaving as with none, and one that fits a budget fits any larger', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.integer({ min: 0, max: 300 }),
          fc.integer({ min: 0, max: 200 }),
          fc.string({ maxLength: 2000 }),
        ),
        fc.integer({ min: 1, max: 4000 }),
        async (work, fuel) => {
          const unbounded = await ended(work);
          const bounded = await ended(work, { fuel });
          const doubled = await ended(work, { fuel: fuel * 2 });
          const fits = bounded.kind !== 'panicked';
          expect(fits ? bounded : unbounded).toEqual(unbounded);
          expect(fits ? doubled : unbounded).toEqual(unbounded);
          expect(fits || bounded.message === outOfFuelMessage).toBe(true);
        },
      ),
      { numRuns: 25 },
    );
  });

  it("panics a segment whose snapshot is past the budget's bytes at its commit", async () => {
    const fillIn = '/pkg/main.fillIn(String, Int)';
    const capped = testRuntime({ budget: { snapshotBytes: 4000 } });
    const program = capped.runtime.deploy(filling);
    expect(await program.start('small', { function: fillIn, arguments: ['a', 10] })).toMatchObject({
      state: { kind: 'finished', outcome: 10n },
    });
    await program.start('large', { function: fillIn, arguments: ['b', 1000] });
    expect(capped.runtime.inspect('a').state.kind).not.toBe('panicked');
    expect(capped.runtime.inspect('b').state).toMatchObject({
      kind: 'panicked',
      message: expect.stringContaining("larger than the 4000 the host's budget allows"),
    });
  });
});

describe("an entry's budget", () => {
  it("is laid over the runtime's field by field, keeping the fields it doesn't give", async () => {
    const capped = testRuntime({ budget: { snapshotBytes: 4000 } });
    const filled = await capped.runtime
      .deploy(filling)
      .activate('b', { call: fillCall(1000), budget: { fuel: 10_000_000 } });
    expect(filled.answers).toEqual([
      expect.objectContaining({
        kind: 'panicked',
        message: expect.stringContaining("larger than the 4000 the host's budget allows"),
      }),
    ]);
  });

  it('lets a retry run a segment its fuel ran out on again with more', async () => {
    const test = testRuntime();
    const program = test.runtime.deploy(filling);
    await program.activate('f', { call: fillCall(1000), budget: { fuel: 1000 } });
    expect(test.runtime.inspect('f').state).toMatchObject({
      kind: 'panicked',
      message: outOfFuelMessage,
    });
    const retried = await test.runtime.retry('f', { budget: { fuel: 10_000_000 } });
    expect(retried.state.kind).not.toBe('panicked');
  });

  it("is refused, as is the runtime's, unless each field is a non-negative integer", async () => {
    const unfit = fc.oneof(
      fc.double().filter((value) => !(Number.isSafeInteger(value) && value >= 0)),
      fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, -1, 0.5, 2 ** 53),
    );
    await fc.assert(
      fc.asyncProperty(unfit, fc.constantFrom('fuel', 'snapshotBytes'), async (value, field) => {
        const budget = { [field]: value };
        expect(() => testRuntime({ budget })).toThrow(Refusal);
        const program = testRuntime().runtime.deploy(filling);
        await expect(program.activate('f', { call: fillCall(1), budget })).rejects.toThrow(Refusal);
      }),
      { numRuns: 20 },
    );
  });

  it('is refused on a start, a retry and a termination too, leaving the panicked instance as it was', async () => {
    const test = testRuntime({ budget: { fuel: 10_000 } });
    const program = test.runtime.deploy(spinning);
    await program.start('main', {});
    const panicked = test.runtime.inspect('c').state;
    const unfit = [{ fuel: Number.NaN }, { snapshotBytes: -1 }, { fuel: 1.5 }];
    const refused = unfit.flatMap((budget) => [
      program.start('other', { budget }),
      test.runtime.retry('c', { budget }),
      test.runtime.terminate('c', { budget }),
    ]);
    for (const call of await Promise.allSettled(refused)) {
      expect(call).toMatchObject({ status: 'rejected', reason: expect.any(Refusal) });
    }
    expect(test.runtime.inspect('c').state).toEqual(panicked);
  });
});

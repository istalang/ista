/**
 * The statement record through a session at its limits (docs/arch/playground.md, The record,
 * Protocols): what a wait says and a page reads once a stream passed its size, and every
 * kind of value as JSON carries it.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { ownCodeShown } from '../../protocol/seen/paths-shown.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach, int, named } from './statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

describe('a wait whose stream passed its size', () => {
  /** A context that waits for the person after more steps than a test's ring keeps. */
  const looping = program(
    runtimeImport,
    'extern live async fn ask(question: String) -> Int',
    'ista async fn work(n: Int) -> Int:',
    '  let total = 0',
    '  for each in 0..n:',
    '    total = total + each',
    '  const answer = await runtime.delegate ask("more?")',
    '  total + answer',
    'live async fn main() -> Int:',
    '  await runtime.once("job") work(20)',
  );

  async function loopingWaits(stepsKept: number) {
    const session = testing(buildOf(looping), { stepsKept });
    await session.startMain();
    const viewed = await session.until(
      'the context and main to wait for the answer',
      ({ calls, starts, contexts }) =>
        calls.get(1)?.toAnswer === true &&
        contexts.get('job')?.state === 'waiting' &&
        starts.get('main')?.state === 'waiting',
    );
    return { ...session, viewed };
  }

  // The present stack and variables are kept whatever is dropped (docs/arch/playground.md).
  it('still reads the waiting context its variables, written by steps long dropped', async () => {
    const { viewed, done } = await loopingWaits(3);
    const [wait] = viewed.contexts.get('job')?.waits ?? [];
    expect(viewed.records.get('context:job')?.authorsFrom).toBeGreaterThan(0);
    const { stack } = await done({
      kind: 'variables',
      paths: ownCodeShown,
      stream: 'context:job',
      frame: wait?.frame ?? -1,
    });
    // It stands on the `delegate` it wrote, whatever calls beneath that one were handed on to it.
    expect(stack[0]).toMatchObject({
      function: '/pkg/main.work',
      site: { line: 7, words: { from: { line: 7, column: 24 }, to: { line: 7, column: 53 } } },
    });
    expect(named(stack[0]?.variables ?? [])).toMatchObject({ n: int(20), total: int(190) });
    // Main's wait too, in the frame it names.
    const [mains] = viewed.starts.get('main')?.waits ?? [];
    const main = await done({
      kind: 'variables',
      paths: ownCodeShown,
      stream: 'start:main',
      frame: mains?.frame ?? -1,
    });
    expect(main.stack[0]).toMatchObject({ function: '/pkg/main.main', site: { line: 10 } });
  });
});

describe('a value of any kind', () => {
  // Both protocols carry JSON: the HTTP transport sends an answer as its text.
  it('is answered as JSON carries it, a whole number by its digits and a long text cut', async () => {
    const values = program(
      'enum Shape { Circle(radius: Float), Dot }',
      'struct Point { x: Int, y: Int }',
      'fn inc(n: Int) -> Int: n + 1',
      'live async fn main() -> Int:',
      '  const big = 123456789012345678901234567890',
      '  const nan = 0.0 / 0.0',
      '  const inf = -1.0 / 0.0',
      '  const text = "hello".repeat(200)',
      '  const pair = (true, "two")',
      '  const lookup: Map<String, Int> = ["a": 1]',
      '  const shape = Shape.Circle(radius: 1.5)',
      '  const dot = Shape.Dot',
      '  const point = Point { x: 1, y: 2 }',
      '  const called = inc',
      '  let many: Array<Int> = []',
      '  for each in 0..100:',
      '    many.push(each)',
      '  many[0]',
    );
    const stream = 'start:main';
    const { startMain, ended, done } = testing(buildOf(values));
    await startMain();
    const last = (await ended()).records.get(stream)?.last ?? -1;
    const steps = await done({ kind: 'steps', stream, from: 0, to: last });
    const { stack } = await done({ kind: 'variables', paths: ownCodeShown, stream, at: last });
    // A value JSON can't carry (a bigint) throws here; one it would lose (NaN, undefined) differs.
    expect(JSON.parse(JSON.stringify({ steps, stack }))).toEqual({ steps, stack });
    const held = named(stack[0]?.variables ?? []);
    expect(held).toMatchObject({
      big: { kind: 'int', text: '123456789012345678901234567890' },
      nan: { kind: 'float', special: 'NaN' },
      inf: { kind: 'float', special: '-Infinity' },
      text: { kind: 'cutText', length: 1000 },
      pair: { kind: 'tuple', items: [true, 'two'] },
      lookup: { kind: 'map', entries: [['a', int(1)]], size: 1 },
      shape: {
        kind: 'variant',
        type: 'Shape',
        variant: 'Circle',
        fields: [{ name: 'radius', value: 1.5 }],
      },
      dot: { kind: 'variant', variant: 'Dot', fields: [] },
      point: {
        kind: 'struct',
        fields: [
          { name: 'x', value: int(1) },
          { name: 'y', value: int(2) },
        ],
      },
      called: { kind: 'function', name: '/pkg/main.inc' },
      many: { kind: 'array', length: 100 },
    });
    const { many } = held;
    const shown = many !== null && typeof many === 'object' && 'items' in many ? many.items : [];
    expect(shown.length).toBeLessThan(100);
  });
});

describe('a variable holding a timer', () => {
  // A time crosses as a number of milliseconds, the runtime's being a bigint.
  it('says when it is due as a wait on it does, a number JSON carries', async () => {
    const pausing = program(
      "from '/std/time' import * as time",
      'live async fn main() -> Int:',
      '  const pause = time.delay(1s)',
      '  await pause',
      '  1',
    );
    const { startMain, done, until } = testing(buildOf(pausing));
    await done({ kind: 'pause' });
    await startMain();
    const viewed = await until(
      'main to wait on its timer',
      ({ starts }) => starts.get('main')?.waits[0]?.kind === 'timer',
    );
    const [wait] = viewed.starts.get('main')?.waits ?? [];
    const { stack } = await done({
      kind: 'variables',
      paths: ownCodeShown,
      stream: 'start:main',
      frame: wait?.frame ?? -1,
    });
    expect(JSON.parse(JSON.stringify(stack))).toEqual(stack);
    const due = wait?.kind === 'timer' ? wait.until : undefined;
    expect(typeof due).toBe('number');
    expect(named(stack[0]?.variables ?? []).pause).toMatchObject({
      kind: 'future',
      of: { kind: 'timer', until: due },
    });
  });
});

describe("a stream that dropped the person's steps behind an older step of a library's", () => {
  // A page says "earlier steps are no longer kept" once the size is passed. It says
  // so of a stretch that began before `record.authorsFrom`, which a `record` event says for it:
  // `first` is the oldest step held, a library's here, and says nothing of the person's.
  it('says where they were dropped: none of them is numbered from `authorsFrom` on', async () => {
    const counting = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int:',
      '  const text = "ab".repeat(2)',
      '  const upTo = await ask("how many?")',
      '  let total = 0',
      '  while total < upTo:',
      '    total = total + 1',
      '  total',
    );
    const stream = 'start:main';
    const lines = async (stepsKept: number) => {
      const { startMain, leftToPerson, done, ended } = testing(buildOf(counting), { stepsKept });
      await startMain();
      await leftToPerson(1);
      await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '20' } });
      const record = (await ended()).records.get(stream);
      const { steps } = await done({ kind: 'steps', stream, from: 0, to: record?.last ?? -1 });
      const held = steps.flatMap((step) =>
        step.kind === 'statement' && step.site?.module === '/pkg/main' ? [step.step] : [],
      );
      return { record, held };
    };
    const whole = await lines(10_000);
    const ring = await lines(6);
    const dropped = whole.held.filter((step) => !ring.held.includes(step));
    expect(ring.record?.last).toBe(whole.record?.last);
    expect(dropped.length).toBeGreaterThan(30);
    expect(ring.record?.first).toBeLessThan(ring.record?.authorsFrom ?? 0);
    expect(dropped.filter((step) => step >= (ring.record?.authorsFrom ?? 0))).toEqual([]);
    expect(ring.held.filter((step) => step < (ring.record?.authorsFrom ?? 0))).toEqual([]);
    expect(whole.record).toMatchObject({ first: 0, authorsFrom: 0 });
  });
});

describe('a moment whose step its stream dropped', () => {
  // design.md §2.4: a value that is a context is shown as what it refers to, at any place looked at.
  it('reads its stack as a stream holding every step does, a future still saying what it is of', async () => {
    const asking = program(
      runtimeImport,
      'extern live async fn ask(question: String) -> Int',
      'ista async fn work(n: Int) -> Int:',
      '  n + await runtime.delegate ask("job?")',
      'live async fn main() -> Int:',
      '  const pending = runtime.once("job") work(1)',
      '  const upTo = await ask("how many?")',
      '  let total = 0',
      '  for each in 0..upTo:',
      '    total = total + each',
      '    const text = "ab".repeat(2)',
      '  total + await ask("more?")',
    );
    const stream = 'start:main';
    const asked = (words: string) => (viewed: { readonly calls: ReadonlyMap<number, unknown> }) =>
      [...viewed.calls].find(([, call]) => JSON.stringify(call).includes(words))?.[0];
    const stood = async (stepsKept: number) => {
      const { startMain, until, done } = testing(buildOf(asking), { stepsKept });
      await startMain();
      const first = await until('main to ask how many', (v) => asked('how many?')(v) !== undefined);
      const call = asked('how many?')(first) ?? -1;
      await done({ kind: 'answer', call, outcome: { kind: 'value', json: '20' } });
      const viewed = await until('main to ask for more', (v) => asked('more?')(v) !== undefined);
      const moment = viewed.moments.find(
        (each) => each.stream === stream && each.step !== undefined,
      );
      const record = viewed.records.get(stream);
      const { stack } = await done({
        kind: 'variables',
        paths: ownCodeShown,
        stream,
        at: moment?.step ?? -1,
      });
      return { moment: moment?.step, record, stack };
    };
    const whole = await stood(10_000);
    const ring = await stood(6);
    expect(ring.moment).toBe(whole.moment);
    expect(ring.moment).toBeLessThan(ring.record?.first ?? 0);
    expect(ring.stack).toEqual(whole.stack);
    expect(named(ring.stack.at(-1)?.variables ?? []).pending).toMatchObject({
      kind: 'future',
      of: { kind: 'instance', instance: 'job' },
    });
  });
});

describe('a context a variable holds, once the call that gave it left the stream', () => {
  // design.md §2.4: a value that is a context is shown as what it refers to, at any place looked at.
  it('is still named at every moment after, each stack read on from the one before', async () => {
    const asks = 6;
    const asking = program(
      runtimeImport,
      'extern live async fn ask(n: Int) -> Int',
      'ista async fn work(n: Int) -> Int: n',
      'live async fn main() -> Int:',
      '  const pending = runtime.once("job") work(1)',
      '  let total = 0',
      `  for each in 0..${asks}:`,
      '    const text = "ab".repeat(2)',
      '    total = total + await ask(each)',
      '  total',
    );
    const stream = 'start:main';
    const { startMain, leftToPerson, ended, done } = testing(buildOf(asking), { stepsKept: 8 });
    await startMain();
    for (let call = 1; call <= asks; call += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: main asks again once it was answered.
      await leftToPerson(call);
      await done({ kind: 'answer', call, outcome: { kind: 'value', json: '1' } });
    }
    const { moments, records } = await ended();
    const waits = moments.filter((each) => each.stream === stream && each.what.kind === 'awaited');
    expect(waits).toHaveLength(asks);
    expect(waits[0]?.step).toBeLessThan(records.get(stream)?.first ?? 0);
    const held = await Promise.all(
      waits.map(async ({ step }) => {
        const { stack } = await done({
          kind: 'variables',
          paths: ownCodeShown,
          stream,
          at: step ?? -1,
        });
        return named(stack.at(-1)?.variables ?? []).pending;
      }),
    );
    const job = { kind: 'future', of: { kind: 'instance', instance: 'job' } };
    expect(held).toMatchObject(waits.map(() => job));
  });
});

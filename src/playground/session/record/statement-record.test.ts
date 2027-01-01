/**
 * The statement record through a session, as a page reads it:
 * stepping through a start and a saved context, a waiting context's stack and variables, what a
 * future is of, and a stream past its size.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { isOfLibrary } from '../../../foundation/language/names/code-owner.ts';
import { callAwaited } from '../../protocol/awaited.ts';
import { streamOf } from '../../protocol/ran-by.ts';
import type { RecordedStep } from '../../protocol/record/record-protocol.ts';
import { ownCodeShown } from '../../protocol/seen/paths-shown.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { savedBy, type sessionTest } from '../session.test-kit.ts';
import { closedAfterEach, int, named } from './statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** An order worked on in a context that asks a person, while `main` goes on and then waits for it. */
const ordering = program(
  runtimeImport,
  'struct Order { id: Int, note: String }',
  'extern live async fn ask(question: String) -> Int',
  'ista async fn work(order: Order) -> Int:',
  '  let total = order.id',
  '  const answer = await runtime.delegate ask(order.note)',
  '  total = total + answer',
  '  total',
  'fn double(n: Int) -> Int:',
  '  const twice = n * 2',
  '  twice',
  'live async fn main() -> Int:',
  '  const order = Order { id: 4, note: "how many?" }',
  '  const pending = runtime.once("job") work(order)',
  '  const small = double(3)',
  '  const got = await pending',
  '  got + small',
);

/** A step as a test reads it: a call by its function, a statement by its line, an end by its kind. */
const brief = (step: RecordedStep): string => {
  switch (step.kind) {
    case 'call':
      return `> ${step.function}`;
    case 'statement':
      return `${step.site?.line}`;
    default:
      return step.kind;
  }
};

/** The ordering program run until its context waits for the person's answer. */
async function orderingWaits(seams: Parameters<typeof sessionTest>[1] = {}) {
  const session = testing(buildOf(ordering), seams);
  await session.startMain();
  // The start waiting is told once nothing more runs: every stream stands as it will.
  const viewed = await session.until(
    'the context and main to wait for the answer',
    ({ calls, starts, contexts, moments }) =>
      calls.get(1)?.toAnswer === true &&
      contexts.get('job')?.state === 'waiting' &&
      starts.get('main')?.state === 'waiting' &&
      savedBy({ moments }).length > 0,
  );
  const all = (stream: string) => session.done({ kind: 'steps', stream, from: 0, to: 1000 });
  const stackAt = async (stream: string, at: number) =>
    (await session.done({ ...ownVariables, stream, at })).stack;
  return { ...session, viewed, all, stackAt };
}

const ownVariables = { kind: 'variables', paths: ownCodeShown } as const;

describe('stepping', () => {
  it('goes through main, forward and back, each step with what it changed', async () => {
    const { all, stackAt } = await orderingWaits();
    const { steps } = await all('start:main');
    /** The steps of the program's own code, and its calls: what a library ran within is its own. */
    const own = new Set(
      steps.flatMap((step) =>
        step.kind === 'call' && !isOfLibrary(step.function) ? [step.frame] : [],
      ),
    );
    // What follows `main`'s last line is the run serving the context's job.
    const mains = steps
      .filter((step) => own.has(step.frame) || (step.kind === 'call' && own.has(step.parent ?? -1)))
      .slice(0, 10);
    expect(mains.map(brief)).toEqual([
      '> /pkg/main.main',
      '13',
      '14',
      '> /std/runtime.once<Int>',
      '15',
      '> /pkg/main.double',
      '10',
      '11',
      'return',
      '16',
    ]);
    expect(steps.map((step) => step.step)).toEqual(steps.map((_, index) => index));
    expect(
      mains.flatMap((step) => (step.kind === 'statement' ? [named(step.changed)] : [])),
    ).toEqual([
      { order: expect.objectContaining({ kind: 'struct', type: 'Order' }) },
      { pending: expect.objectContaining({ kind: 'future' }) },
      { small: int(6) },
      { twice: int(6) },
      {},
      {},
    ]);
    const forward: unknown[] = [];
    for (const { step } of steps) {
      // biome-ignore lint/performance/noAwaitInLoops: a page steps one at a time.
      forward.push(await stackAt('start:main', step));
    }
    const back: unknown[] = [];
    for (const { step } of steps.toReversed()) {
      // biome-ignore lint/performance/noAwaitInLoops: a page steps one at a time.
      back.unshift(await stackAt('start:main', step));
    }
    expect(back).toEqual(forward);
    // Inside `double`, `main` stands at the line calling it, `small` not written yet.
    const stepOf = (line: number) =>
      steps.find((step) => step.kind === 'statement' && step.site?.line === line)?.step ?? -1;
    const inside = await stackAt('start:main', stepOf(10));
    expect(inside.map((frame) => [frame.function, frame.site?.line])).toEqual([
      ['/pkg/main.double', 10],
      ['/pkg/main.main', 15],
    ]);
    // A line's own variable is there from the next: `twice`, written on line 10, on line 11.
    expect(named(inside[0]?.variables ?? [])).toEqual({ n: int(3) });
    const after = await stackAt('start:main', stepOf(11));
    expect(named(after[0]?.variables ?? [])).toMatchObject({ twice: int(6) });
    expect(Object.keys(named(inside[1]?.variables ?? []))).toEqual(['order', 'pending']);
  });

  it('goes through a saved context, named by the function it runs and what it was given', async () => {
    const { viewed, all, stackAt } = await orderingWaits();
    expect(savedBy(viewed)).toContain('context:job');
    expect(viewed.contexts.get('job')).toMatchObject({
      function: '/pkg/main.work',
      inputs: [{ kind: 'struct', type: 'Order' }],
    });
    const { steps } = await all('context:job');
    const isOwn = (step: RecordedStep) =>
      step.kind === 'statement' && !isOfLibrary(step.site?.module ?? '');
    const lines = steps.filter(isOwn).map(brief);
    expect(lines).toEqual(['14', '5', '6']);
    const totals: unknown[] = [];
    for (const { step } of steps.filter(isOwn).slice(1)) {
      // biome-ignore lint/performance/noAwaitInLoops: a page steps one at a time.
      totals.push(named((await stackAt('context:job', step))[0]?.variables ?? []).total);
    }
    expect(totals).toEqual([undefined, int(4)]);
  });
});

describe('a waiting context', () => {
  it('says the frame it waits in, whose stack has its variables by name', async () => {
    const { viewed, done } = await orderingWaits();
    const [wait] = viewed.contexts.get('job')?.waits ?? [];
    expect(wait).toMatchObject({ kind: 'job', call: 1, site: { line: 6 } });
    const waitedIn = wait?.frame ?? -1;
    const { stack } = await done({ ...ownVariables, stream: 'context:job', frame: waitedIn });
    // The block that called it gave its future and returned: `work` alone still runs.
    expect(stack.map((frame) => [frame.function, frame.site?.line])).toEqual([
      ['/pkg/main.work', 6],
    ]);
    expect(named(stack[0]?.variables ?? [])).toMatchObject({ total: int(4) });
  });

  it("has the std's frames in its call stack, each on a line of its own", async () => {
    const { all, stackAt } = await orderingWaits();
    const called = (await all('context:job')).steps.find(
      (step) => step.kind === 'call' && isOfLibrary(step.function),
    );
    const stack = await stackAt('context:job', called?.step ?? -1);
    expect(stack.map((frame) => [frame.function, frame.site?.line])).toEqual([
      ['/std/runtime.delegate<Int>', undefined],
      ['/pkg/main.work', 6],
      ['/pkg/main.main.lambda', 14],
    ]);
    // The job's live code is a stream of its own: the block alone, none of the frames serving it.
    const job = streamOf({ job: { context: 'job', number: 0, attempt: 0 } });
    const serving = (await all(job)).steps.find(
      (step) => step.kind === 'call' && step.function === '/pkg/main.work.lambda',
    );
    const served = await stackAt(job, serving?.step ?? -1);
    expect(served.map((frame) => frame.function)).toEqual(['/pkg/main.work.lambda']);
    const ofMain = (await all('start:main')).steps.map((step) =>
      step.kind === 'call' ? step.function : undefined,
    );
    expect(ofMain).not.toContain('/pkg/main.work.lambda');
  });
});

describe('what a context runs', () => {
  const blocks = program(
    runtimeImport,
    'fn twice(n: Int) -> Int: n * 2',
    'ista async fn work(n: Int) -> Int: n + 1',
    'live async fn main() -> Int:',
    '  const short = await runtime.once("short") work(1)',
    '  const braced = await runtime.once("braced") { work(2) }',
    '  const longer = await runtime.once("longer") {',
    '    const doubled = twice(3)',
    '    work(doubled)',
    '  }',
    '  short + braced + longer',
  );

  it('is the function a block of one call calls, with its input; any other block is itself', async () => {
    const { startMain, ended } = testing(buildOf(blocks));
    await startMain();
    const { contexts } = await ended();
    const runs = (name: string) => {
      const { function: called, inputs } = contexts.get(name) ?? {};
      return { called, inputs };
    };
    expect(runs('short')).toEqual({ called: '/pkg/main.work', inputs: [int(1)] });
    expect(runs('braced')).toEqual({ called: '/pkg/main.work', inputs: [int(2)] });
    // Its first call is a helper's: the block is what the context runs.
    expect(runs('longer')).toEqual({ called: '/pkg/main.main.lambda', inputs: undefined });
  });
});

describe('a wait in a statement written over several lines', () => {
  it('stands at that statement, by the call it is in and not by its line', async () => {
    const spread = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn count(depth: Int) -> Int:',
      '  if depth == 0:',
      '    return await ask("deep")',
      '  const below = [',
      '    1,',
      '    await count(depth - 1),',
      '  ]',
      '  below[1]',
      'live async fn main() -> Int:',
      '  await count(2)',
    );
    expect(buildOf(spread)).toMatchObject({ kind: 'built' });
    const { startMain, leftToPerson, startIs, done } = testing(buildOf(spread));
    await startMain();
    await leftToPerson(1);
    const { starts } = await startIs('main', 'waiting');
    const [wait] = starts.get('main')?.waits ?? [];
    expect(wait).toMatchObject({ kind: 'call', call: 1, site: { line: 4 } });
    const waitedIn = wait?.frame ?? -1;
    const { stack } = await done({ ...ownVariables, stream: 'start:main', frame: waitedIn });
    // The innermost of three calls of one function, each standing at a line of its own: the line
    // of the call it stands on, which its statement began two lines before.
    expect(stack.map((frame) => [frame.function, frame.site?.line])).toEqual([
      ['/pkg/main.count', 4],
      ['/pkg/main.count', 7],
      ['/pkg/main.count', 7],
      ['/pkg/main.main', 11],
    ]);
    expect(stack.map((frame) => named(frame.variables).depth)).toEqual([
      int(0),
      int(1),
      int(2),
      undefined,
    ]);
  });
});

describe('a future', () => {
  it('of a context says which', async () => {
    const { done, viewed } = await orderingWaits();
    const [wait] = viewed.starts.get('main')?.waits ?? [];
    expect(wait).toMatchObject({ kind: 'instance', instance: 'job', site: { line: 16 } });
    const {
      stack: [main],
    } = await done({
      kind: 'variables',
      paths: ownCodeShown,
      stream: 'start:main',
      frame: wait?.frame ?? -1,
    });
    expect(named(main?.variables ?? []).pending).toMatchObject({
      kind: 'future',
      of: { kind: 'instance', instance: 'job' },
    });
  });

  it('of an external call says which call, by its number, as a wait on it does', async () => {
    const asking = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int:',
      '  const first = ask("one")',
      '  const second = ask("two")',
      '  const sum = await second + 1',
      '  sum + await first',
    );
    const { startMain, leftToPerson, startIs, done, until } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(2);
    const { starts } = await startIs('main', 'waiting');
    // Two open calls of one extern: the wait is on the one awaited, not on the last made.
    const [wait] = starts.get('main')?.waits ?? [];
    expect(wait).toMatchObject({ kind: 'call', call: 2, site: { line: 5 } });
    const waitedIn = wait?.frame ?? -1;
    const { stack } = await done({ ...ownVariables, stream: 'start:main', frame: waitedIn });
    expect(named(stack[0]?.variables ?? [])).toMatchObject({
      first: { kind: 'future', of: { kind: 'call', call: 1 } },
      second: { kind: 'future', of: { kind: 'call', call: 2 } },
    });
    await done({ kind: 'answer', call: 2, outcome: { kind: 'value', json: '5' } });
    const moved = await until(
      'main to wait on its first call',
      (viewed) => viewed.starts.get('main')?.waits.map(callAwaited)[0] === 1,
    );
    const [later] = moved.starts.get('main')?.waits ?? [];
    expect(later).toMatchObject({ kind: 'call', call: 1, site: { line: 6 } });
  });
});

describe('a variable holding a context', () => {
  it('names it, so a page shows the result that context gives later', async () => {
    const spawning = program(
      runtimeImport,
      'extern live async fn ask(question: String) -> Int',
      'ista async fn work(n: Int) -> Int:',
      '  n + await runtime.delegate ask("more?")',
      'ista async fn parent() -> Int:',
      '  const child = spawn work(4)',
      '  match await child.result():',
      '    case Ok(got): got',
      '    case Err(_): 0',
      'live async fn main() -> Int:',
      '  await runtime.once("parent") parent()',
    );
    const { startMain, leftToPerson, contextIs, done, ended } = testing(buildOf(spawning));
    await startMain();
    await leftToPerson(1);
    const { contexts } = await contextIs('parent', 'waiting');
    const [wait] = contexts.get('parent')?.waits ?? [];
    const { stack } = await done({
      kind: 'variables',
      paths: ownCodeShown,
      stream: 'context:parent',
      frame: wait?.frame ?? -1,
    });
    const held = named(stack[0]?.variables ?? []).child;
    const name = held !== null && typeof held === 'object' && 'name' in held ? held.name : '';
    expect(held).toMatchObject({ kind: 'instance' });
    expect(contexts.get(String(name))).toMatchObject({
      function: '/pkg/main.work',
      inputs: [int(4)],
    });
    expect(contexts.get(String(name))?.returned).toBeUndefined();
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '3' } });
    const over = await ended();
    // The context the variable names stands finished now, with its result.
    expect(over.contexts.get(String(name))).toMatchObject({ state: 'returned', returned: int(7) });
  });
});

describe('a stream past its size', () => {
  it('says earlier steps are no longer kept, later ones keeping their numbers', async () => {
    const counting = program(
      'fn sum(upTo: Int) -> Int:',
      '  let total = 0',
      '  let each = 0',
      '  while each < upTo:',
      '    total = total + each',
      '    each = each + 1',
      '  total',
      'live async fn main() -> Int:',
      '  sum(5)',
    );
    const stream = 'start:main';
    const read = async (seams: Parameters<typeof sessionTest>[1]) => {
      const { startMain, ended, done, send } = testing(buildOf(counting), seams);
      await startMain();
      const span = (await ended()).records.get(stream);
      const { first, steps } = await done({ kind: 'steps', stream, from: 0, to: 1000 });
      const stacks = await Promise.all(
        steps.map(({ step }) => done({ kind: 'variables', paths: ownCodeShown, stream, at: step })),
      );
      return { span, first, steps, stacks, send };
    };
    const whole = await read({});
    const ring = await read({ stepsKept: 4 });
    const last = whole.steps.length - 1;
    expect(last).toBeGreaterThan(8);
    expect(whole.span).toMatchObject({ first: 0, last });
    expect(ring.span).toMatchObject({ first: last - 3, last });
    expect(ring.first).toBe(last - 3);
    expect(ring.steps).toEqual(whole.steps.slice(-4));
    expect(ring.stacks).toEqual(whole.stacks.slice(-4));
    const dropped = await ring.send({ kind: 'variables', paths: ownCodeShown, stream, at: 0 });
    expect(dropped).toMatchObject({ kind: 'refused' });
  });
});

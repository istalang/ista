/**
 * What is asked of the program from outside it (docs/arch/playground-plugins.md): a
 * start and a call into a running context, by a page and by a stand-in's host half alike.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { writtenHost } from '../testing/fixture.test-kit.ts';
import { buildOf, program } from '../testing/program-build.test-kit.ts';
import { int } from './record/statement-record.test-kit.ts';
import { nameOf, sessionTest } from './session.test-kit.ts';

/** A context waiting for a number given by a call into it, which is what `main` gives. */
const waiting = program(
  "from '/std/inbox' import Inbox",
  runtimeImport,
  'ista const _numbers = Inbox.create<Int>()',
  'ista fn give(number: Int) -> Int:',
  '  _numbers.send(number)',
  '  number + 1',
  'ista async fn taking() -> Int: await _numbers.receive()',
  'live async fn main() -> Int: await runtime.once("taker") taking()',
  'live async fn other() -> Int: 7',
);

/** A stand-in doing what a command says through its base's `app`, a call's result its answer. */
const asking = () =>
  writtenHost(
    '/pkg/host/asking.ts',
    [
      'export default {};',
      'export const playground = {',
      "  id: 'asking',",
      '  connect: (base) => base.commands((command) =>',
      "    command.kind === 'start'",
      '      ? base.app.start(command.function)',
      '      : base.app.call(command.context, command.function, command.arguments)),',
      '};',
    ].join('\n'),
  );

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const give = '/pkg/main.give(Int)';

describe('a call into a running context', () => {
  it('from a page gives its result, and the context goes on with what it brought', async () => {
    const { startMain, done, contextIs, ended } = testing(buildOf(waiting));
    await startMain();
    await contextIs('taker', 'waiting');
    const called = await done({
      kind: 'call',
      context: 'taker',
      function: give,
      arguments: '[41]',
    });
    expect(called).toEqual({ json: '42' });
    const { starts } = await ended();
    expect(starts.get('main')?.returned).toEqual(int(41));
  });

  it('is refused for a context that is not running, and after the run ended', async () => {
    const { startMain, send, done, contextIs, ended } = testing(buildOf(waiting));
    await startMain();
    await contextIs('taker', 'waiting');
    const none = await send({ kind: 'call', context: 'nobody', function: give, arguments: '[1]' });
    expect(none).toMatchObject({ kind: 'refused' });
    await done({ kind: 'stop' });
    await ended();
    const late = await send({ kind: 'call', context: 'taker', function: give, arguments: '[1]' });
    expect(late).toMatchObject({ kind: 'refused' });
  });

  it('still open as the session is closed is refused', async () => {
    const slow = program(
      runtimeImport,
      "from '/std/time' import * as time",
      'ista async fn later() -> Int:',
      '  await time.delay(1h)',
      '  1',
      'ista async fn taking() -> Int:',
      '  await time.delay(2h)',
      '  2',
      'live async fn main() -> Int: await runtime.once("taker") taking()',
    );
    const { startMain, done, send, contextIs, close } = testing(buildOf(slow));
    await done({ kind: 'pause' });
    await startMain();
    await contextIs('taker', 'waiting');
    const sent = send({
      kind: 'call',
      context: 'taker',
      function: '/pkg/main.later()',
      arguments: '[]',
    });
    close();
    expect(await sent).toEqual({
      kind: 'refused',
      why: 'The context ended before it answered.',
    });
  });

  it("from a stand-in's host half gives it the result as a value", async () => {
    const { startMain, done, contextIs, ended, until } = testing(buildOf(waiting, [asking()]));
    await until('the stand-in to load', ({ standIns }) => standIns.has('asking'));
    await startMain();
    await contextIs('taker', 'waiting');
    const command = { kind: 'call', context: 'taker', function: give, arguments: [9] };
    expect(await done({ kind: 'standIn', id: 'asking', command })).toBe(10);
    expect((await ended()).starts.get('main')?.returned).toEqual(int(9));
  });
});

describe('arguments the program cannot take', () => {
  it('fail the one start and refuse the one call, each with why', async () => {
    const taking = program(
      "from '/std/inbox' import Inbox",
      runtimeImport,
      'ista const _numbers = Inbox.create<Int>()',
      'ista fn give(number: Int) -> Int: number',
      'ista async fn taking() -> Int: await _numbers.receive()',
      'live async fn main() -> Int: await runtime.once("taker") taking()',
      'live async fn other(number: Int) -> Int: number',
    );
    const { startMain, done, send, contextIs, until } = testing(buildOf(taking));
    await startMain();
    await contextIs('taker', 'waiting');
    const other = '/pkg/main.other(Int)';
    const name = nameOf(
      (await done({ kind: 'start', function: other, arguments: '["many"]' })).ran,
    );
    const failed = await until(
      'the start to fail',
      ({ starts }) => starts.get(name)?.error !== undefined,
    );
    expect(failed.starts.get(name)?.error?.message).toBe(
      '/pkg/main.other(Int) argument 1: expected an integer, found a string',
    );
    const few = await send({ kind: 'call', context: 'taker', function: give, arguments: '[]' });
    expect(few).toEqual({
      kind: 'refused',
      why: '/pkg/main.give(Int) takes 1 arguments, as a JSON array of them.',
    });
    expect(failed.run?.life).toBe('live');
  });
});

/** A `main` that waits for the person. */
const asked = program(
  'extern live async fn ask(question: String) -> Int',
  'live async fn main() -> Int: await ask("How many?")',
);

/** A stand-in that starts `main` as it connects. */
const eager = () =>
  writtenHost(
    '/pkg/host/eager.ts',
    "export default {};\nexport const playground = { id: 'eager', connect: (base) => base.app.start('/pkg/main.main()') };",
  );

describe("a start asked by a stand-in's host half", () => {
  it('is made by the session, beside what runs', async () => {
    const { startMain, done, contextIs, until } = testing(buildOf(waiting, [asking()]));
    await until('the stand-in to load', ({ standIns }) => standIns.has('asking'));
    await startMain();
    await contextIs('taker', 'waiting');
    await done({
      kind: 'standIn',
      id: 'asking',
      command: { kind: 'start', function: '/pkg/main.other()' },
    });
    const started = await until('the other start to end', ({ starts }) =>
      [...starts.values()].some(
        (each) => each.function === '/pkg/main.other()' && each.state === 'returned',
      ),
    );
    expect(
      [...started.starts.values()].find((each) => each.function === '/pkg/main.other()')?.returned,
    ).toEqual(int(7));
    expect(started.run?.life).toBe('live');
  });

  it('into a context is told as the stand-in having started it, no person', async () => {
    const { done, until } = testing(buildOf(waiting, [asking()]));
    await until('the stand-in to load', ({ standIns }) => standIns.has('asking'));
    await done({
      kind: 'standIn',
      id: 'asking',
      command: { kind: 'start', function: '/pkg/main.taking()' },
    });
    const { contexts } = await until('its context to wait', (viewed) =>
      [...viewed.contexts.values()].some(({ state }) => state === 'waiting'),
    );
    expect([...contexts.values()].map(({ parent, startedBy }) => ({ parent, startedBy }))).toEqual([
      { parent: undefined, startedBy: { standIn: 'asking' } },
    ]);
  });

  it('of `main` begins no run anew: refused where one lives, a person’s press going on', async () => {
    const { startMain, until, view } = testing(buildOf(asked, [eager()]));
    await until('the stand-in’s own start to begin', ({ starts }) => starts.has('main'));
    const before = view.get().run?.run ?? 0;
    expect(await startMain()).toEqual({ ran: { start: 'main' } });
    const { run, logs } = await until('it to be told no', (viewed) => viewed.logs.length > 0);
    expect(run).toMatchObject({ run: before + 1, life: 'live' });
    expect(logs).toMatchObject([
      {
        by: { standIn: 'eager' },
        text: 'Its start of /pkg/main.main() was refused: A run lives, and only a person begins it anew.',
      },
    ]);
  });

  it('of `main` as a person presses it while the runner loads leaves one run, the start of one', async () => {
    const { builds, startMain, leftToPerson, until, view } = testing();
    await builds(buildOf(asked, [eager()]));
    const before = view.get().run?.run ?? 0;
    expect(await startMain()).toEqual({ ran: { start: 'main' } });
    await until('the stand-in to be told no', ({ logs }) => logs.length > 0);
    const { run, starts, calls } = await leftToPerson(1);
    expect(run).toMatchObject({ run: before, life: 'live' });
    expect([...starts.keys()]).toEqual(['main']);
    expect(calls.size).toBe(1);
  });

  it('that is refused is told as a log of the stand-in, never dropped', async () => {
    const { done, until } = testing(buildOf(waiting, [asking()]));
    await until('the stand-in to load', ({ standIns }) => standIns.has('asking'));
    await done({
      kind: 'standIn',
      id: 'asking',
      command: { kind: 'start', function: '/pkg/main.missing()' },
    });
    const { logs, run } = await until('the refusal to be told', (viewed) => viewed.logs.length > 0);
    expect(logs).toMatchObject([
      {
        level: 'error',
        by: { standIn: 'asking' },
        text: "Its start of /pkg/main.missing() was refused: The program has no start keyed '/pkg/main.missing()'.",
      },
    ]);
    expect(run?.life).toBe('none');
  });
});

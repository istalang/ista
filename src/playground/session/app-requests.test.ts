/**
 * What is asked of the program from outside it (docs/work/playground/design.md §4.1, §4.2): a
 * start and a call into a running context, by a page and by a stand-in's host half alike.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { buildOf, program, writtenHost } from '../testing/fixture.test-kit.ts';
import { sessionTest } from './session.test-kit.ts';

/** A context waiting for a number given by a call into it, which is what `main` gives. */
const waiting = program(
  "from '/std/inbox' import Inbox",
  "from '/std/runtime' import * as runtime",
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
    const { contexts } = await ended();
    expect(contexts.get('main')?.result).toBe('41');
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

  it("from a stand-in's host half gives it the result as a value", async () => {
    const { startMain, done, contextIs, ended, until } = testing(buildOf(waiting, [asking()]));
    await until('the stand-in to load', ({ standIns }) => standIns.has('asking'));
    await startMain();
    await contextIs('taker', 'waiting');
    const command = { kind: 'call', context: 'taker', function: give, arguments: [9] };
    expect(await done({ kind: 'standIn', id: 'asking', command })).toBe(10);
    expect((await ended()).contexts.get('main')?.result).toBe('9');
  });
});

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
    const started = await until('the other start to end', ({ contexts }) =>
      [...contexts.values()].some(
        (each) => each.function === '/pkg/main.other()' && each.state === 'finished',
      ),
    );
    expect(
      [...started.contexts.values()].find((each) => each.function === '/pkg/main.other()')?.result,
    ).toBe('7');
    expect(started.run?.life).toBe('live');
  });
});

/**
 * What Start begins (docs/arch/playground.md, The run): a host's start of a function that runs
 * live, a call into a context of its own for one that runs in a context, each in the newest
 * build when no run lives; and what stays of the calls a run left open.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { pairedRunner } from '../runner/paired-runner.test-kit.ts';
import { fixtureBuild } from '../testing/fixture.test-kit.ts';
import { buildOf, program } from '../testing/program-build.test-kit.ts';
import { int } from './record/statement-record.test-kit.ts';
import { nameOf, sessionTest, startedAt } from './session.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const welcome = '/pkg/main.welcome(String)';

describe('starting a function that runs in a context', () => {
  it('is answered with the context it began, where a live function is with its start', async () => {
    const { done, startMain } = testing(fixtureBuild());
    expect((await startMain()).ran).toEqual({ start: 'main' });
    const begun = await done({ kind: 'start', function: welcome, arguments: '["bo@example.com"]' });
    expect(begun.ran).toEqual({ context: `${welcome}#2` });
  });

  it('calls it into a context of its own, which begins, saves and returns as any other', async () => {
    const { done, ended } = testing(fixtureBuild());
    const name = nameOf(
      (
        await done({
          kind: 'start',
          function: welcome,
          arguments: '["bo@example.com"]',
        })
      ).ran,
    );
    expect(name).toBe(`${welcome}#1`);
    const { contexts, starts, moments, calls, run } = await ended();
    expect(contexts.get(name)?.inputs).toEqual(['bo@example.com']);
    expect(run?.end).toEqual({ how: 'finished' });
    expect(starts.size).toBe(0);
    expect(contexts.get(name)).toMatchObject({
      kind: 'context',
      function: '/pkg/main.welcome',
      state: 'returned',
      returned: { kind: 'int', text: '1' },
    });
    expect(contexts.get(name)?.parent).toBeUndefined();
    expect(contexts.get(name)?.startedBy).toBe('person');
    // What it made itself, the program named: no start of the page's.
    expect(contexts.get(`${name}/1`)?.startedBy).toBeUndefined();
    expect([...contexts.keys()]).toEqual([name, `${name}/1`]);
    expect(calls.get(1)).toMatchObject({ by: { job: { context: name } }, state: 'done' });
    const own = moments.filter(({ stream }) => stream === `context:${name}`);
    expect(own.map(({ what }) => what.kind)).toEqual([
      'began',
      'awaited',
      'saved',
      'answered',
      'returned',
      'saved',
    ]);
  });

  it('starts nothing with inputs that do not fit, and says why', async () => {
    const { send, view } = testing(fixtureBuild());
    const answer = await send({ kind: 'start', function: welcome, arguments: '[3]' });
    expect(answer).toMatchObject({ kind: 'refused' });
    expect(view.get().run?.life).toBe('none');
    expect(view.get().contexts.size).toBe(0);
  });

  it('tells one that never reached a save as failed, with what it said', async () => {
    const failing = program(
      'ista async fn fails(n: Int) -> Int:',
      '  panic("no such order")',
      'live async fn main() -> Int: 1',
    );
    const { done, ended } = testing(buildOf(failing));
    const name = nameOf(
      (
        await done({
          kind: 'start',
          function: '/pkg/main.fails(Int)',
          arguments: '[1]',
        })
      ).ran,
    );
    const { contexts, moments } = await ended();
    expect(contexts.get(name)).toMatchObject({
      state: 'failed',
      error: { message: 'no such order' },
    });
    expect(moments.map(({ stream, what }) => [stream, what.kind])).toEqual([
      [`context:${name}`, 'began'],
      [`context:${name}`, 'failed'],
    ]);
  });
});

/** A question holding `main` open, and a function a person starts beside it. */
const beside = program(
  'extern live async fn ask(question: String) -> Int',
  'ista async fn triple(n: Int) -> Int: n * 3',
  'live async fn main() -> Int: await ask("How many?")',
);

const tripleNamed = /^\/pkg\/main\.triple\(Int\)#\d+$/u;

describe('starting one beside a run that lives', () => {
  it('names each its own, among the contexts, its moments in the one order with the run', async () => {
    const { done, startMain, leftToPerson, contextIs, until } = testing(buildOf(beside));
    await startMain();
    const { run } = await leftToPerson(1);
    const triple = { kind: 'start', function: '/pkg/main.triple(Int)' } as const;
    const first = await done({ ...triple, arguments: '[1]' });
    const second = await done({ ...triple, arguments: '[2]' });
    expect(nameOf(first.ran)).toMatch(tripleNamed);
    expect(nameOf(second.ran)).toMatch(tripleNamed);
    expect(nameOf(second.ran)).not.toBe(nameOf(first.ran));
    await contextIs(nameOf(second.ran), 'returned');
    const {
      moments,
      contexts,
      starts,
      run: after,
    } = await until(
      'both to be told saved',
      (viewed) => viewed.moments.filter(({ what }) => what.kind === 'saved').length === 2,
    );
    // The run is the one that lived, `main` still at its question.
    expect(after).toMatchObject({ run: run?.run, life: 'live' });
    expect([...starts.keys()]).toEqual(['main']);
    expect(starts.get('main')).toMatchObject({ state: 'waiting', waits: [{ call: 1 }] });
    expect(contexts.get(nameOf(first.ran))).toMatchObject({
      state: 'returned',
      returned: { text: '3' },
    });
    expect(contexts.get(nameOf(second.ran))).toMatchObject({
      state: 'returned',
      returned: { text: '6' },
    });
    expect(contexts.get(nameOf(second.ran))?.parent).toBeUndefined();
    expect(moments.map(({ moment }) => moment)).toEqual(moments.map((_, index) => index));
    expect(moments.map(({ stream, what }) => `${stream} ${what.kind}`)).toEqual([
      'start:main began',
      'start:main awaited',
      ...[first, second].flatMap(({ ran }) =>
        ['began', 'returned', 'saved'].map((kind) => `context:${nameOf(ran)} ${kind}`),
      ),
    ]);
  });
});

const counting = (count: number) =>
  program('ista async fn same(n: Int) -> Int: n', `live async fn main() -> Int: ${count}`);

describe('starting after a build made since the last run ended', () => {
  it('runs in that build', async () => {
    const { builds, startMain, ended } = testing(buildOf(counting(1)));
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(1));
    await builds(buildOf(counting(2)));
    await startMain();
    const second = await ended();
    expect(second.starts.get('main')?.returned).toEqual(int(2));
    expect(second.build).toMatchObject({ taken: { number: 2 } });
    expect(second.run).toMatchObject({ build: 2 });
  });

  it('runs in it for a function that runs in a context too, beginning clean', async () => {
    const { builds, startMain, done, ended, until } = testing(buildOf(counting(1)));
    await startMain();
    const first = await ended();
    await builds(buildOf(counting(2)));
    const name = nameOf(
      (
        await done({
          kind: 'start',
          function: '/pkg/main.same(Int)',
          arguments: '[4]',
        })
      ).ran,
    );
    const second = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== first.run?.run,
    );
    expect(second.run).toMatchObject({ build: 2, end: { how: 'finished' } });
    expect(second.build).toMatchObject({ taken: { number: 2 } });
    expect(second.starts.size).toBe(0);
    expect(second.contexts.get(name)).toMatchObject({ state: 'returned', returned: { text: '4' } });
    expect(second.moments.map(({ moment, stream }) => [moment, stream])).toEqual(
      [0, 1, 2].map((moment) => [moment, `context:${name}`]),
    );
  });
});

/** Two questions asked at once, the second still open when the first crashes the run. */
const asking = program(
  'extern live async fn ask(question: String) -> Int',
  'live async fn main() -> Int:',
  '  const first = ask("How many?")',
  '  const second = ask("How much?")',
  '  await first + await second',
);

describe('a call open when its run crashed', () => {
  it('stands as never answered, and the one that crashed as answered', async () => {
    const { done, send, startMain, leftToPerson, ended } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(2);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'crash', message: 'Down.' } });
    const { calls, run } = await ended();
    expect(run?.end).toEqual({ how: 'crashed', call: 1 });
    expect(calls.get(1)).toMatchObject({ state: 'done', outcome: { kind: 'crash' } });
    // Never answered, and still the person's: what To answer lists once the run is over.
    expect(calls.get(2)).toMatchObject({ state: 'unanswered', toAnswer: true });
    expect(calls.get(2)?.outcome).toBeUndefined();
    const late = await send({ kind: 'answer', call: 2, outcome: { kind: 'value', json: '1' } });
    expect(late).toMatchObject({ kind: 'refused' });
  });
});

describe('an answer held as its run ended', () => {
  it('never passed: its call stands as never answered, and nothing is offered to let through', async () => {
    const { done, startMain, leftToPerson, callIs, ended } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(2);
    await done({ kind: 'pause' });
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '40' } });
    await callIs(1, 'held');
    await done({ kind: 'stop' });
    const { calls, next } = await ended();
    expect(calls.get(1)).toMatchObject({ state: 'unanswered', toAnswer: false });
    expect(calls.get(1)?.endedWhere).toBeDefined();
    expect(next).toMatchObject({ held: [] });
    expect(next?.step).toBeUndefined();
  });
});

describe('a start that is refused', () => {
  it('leaves the clock of the run that ended where it ended', async () => {
    let now = startedAt;
    const { send, startMain, ended, view } = testing(buildOf(counting(1)), { realNow: () => now });
    await startMain();
    const { clock } = await ended();
    now += 60_000;
    expect(
      await send({ kind: 'start', function: '/pkg/main.missing()', arguments: '[]' }),
    ).toMatchObject({ kind: 'refused' });
    expect(view.get().clock).toBe(clock);
  });
});

describe('a session closed', () => {
  it('takes no command more: a start makes no runner nothing would end', async () => {
    let runners = 0;
    const closed = testing(buildOf(counting(1)), {
      runners: () => {
        runners += 1;
        return pairedRunner();
      },
    });
    await closed.startMain();
    await closed.ended();
    const before = runners;
    closed.session.close();
    expect(
      await closed.send({ kind: 'start', function: '/pkg/main.main()', arguments: '[]' }),
    ).toEqual({ kind: 'refused', why: 'The session is closed.' });
    expect(runners).toBe(before);
  });
});

describe('a start pressed while its runner loads', () => {
  it('goes on in the build made meanwhile, however many are', async () => {
    const { startMain, builds, ended } = testing(buildOf(counting(1)));
    const started = startMain();
    await builds(buildOf(counting(2)));
    await builds(buildOf(counting(3)));
    expect(await started).toEqual({ ran: { start: 'main' } });
    const over = await ended();
    expect(over.starts.get('main')?.returned).toEqual(int(3));
    expect(over.build?.taken?.number).toBe(3);
  });

  it('begins `main` clean once more where it was pressed twice, each its own run', async () => {
    const waiting = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int: await ask("How many?")',
    );
    const { startMain, leftToPerson } = testing(buildOf(waiting));
    const [first, second] = [startMain(), startMain()];
    const { ran } = await first;
    expect(await second).toEqual({ ran });
    const over = await leftToPerson(1);
    expect(over.calls.size).toBe(1);
    expect([...over.starts.keys()]).toEqual(['main']);
  });

  it('is refused where the new build has no such function', async () => {
    const { send, builds } = testing(buildOf(counting(1)));
    const started = send({ kind: 'start', function: '/pkg/main.other()', arguments: '[]' });
    await builds(buildOf(program('live async fn main() -> Int: 2')));
    expect(await started).toEqual({
      kind: 'refused',
      why: "The program has no start keyed '/pkg/main.other()'.",
    });
  });

  it('is refused where the run is stopped, or its session closed, first', async () => {
    const why = 'The run it was to start in ended first.';
    const main = { kind: 'start', function: '/pkg/main.main()', arguments: '[]' } as const;
    const stopped = testing(buildOf(counting(1)));
    const first = stopped.send(main);
    await stopped.done({ kind: 'stop' });
    expect(await first).toEqual({ kind: 'refused', why });
    stopped.close();
    const closed = testing();
    await closed.builds(buildOf(counting(1)));
    const second = closed.send(main);
    closed.close();
    expect(await second).toEqual({ kind: 'refused', why });
  });
});

/**
 * A session's external calls (docs/arch/playground-plugins.md): held and answered by one path,
 * each answer checked against the call's type, every call recorded with its line and answerer, and
 * a start refused for a synchronous call nobody implements.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { callAwaited } from '../../protocol/awaited.ts';
import { fixtureBuild, fixtureProgram, writtenHost } from '../../testing/fixture.test-kit.ts';
import { buildOf, linkedKit, program } from '../../testing/program-build.test-kit.ts';
import { int } from '../record/statement-record.test-kit.ts';
import { sessionTest } from '../session.test-kit.ts';

const send = '/pkg/main.send(String, String)';
const wrongOfAsk = /^\/pkg\/host\/counting\.ts gave what doesn't fit ask: /u;

/** A program awaiting one answer nobody implements, which is what `main` gives. */
const asking = program(
  'extern live async fn ask(question: String) -> Int',
  'live async fn main() -> Int: await ask("How many?")',
);

/** A library making a call in the live code that asks it, and one its context delegates. */
const kit = linkedKit({
  mail: program(
    runtimeImport,
    'extern live async fn send(text: String) -> Int',
    'live async fn sent(text: String) -> Int:',
    '  await send(text)',
    'ista async fn sentOnce(text: String) -> Int:',
    '  await runtime.delegate send(text)',
    'live async fn sentTwice(text: String) -> Int:',
    '  _ = await send(text)',
    '  await send(text)',
    'ista async fn sentAgain(text: String) -> Int:',
    '  await runtime.delegate sentTwice(text)',
  ),
});

const mailing = program(
  runtimeImport,
  "from '/lib/kit/mail' import sent, sentOnce",
  'live async fn main() -> Int:',
  '  _ = await sent("live")',
  '  await runtime.once("job") working()',
  'ista async fn working() -> Int:',
  '  await sentOnce("delegated")',
);

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

describe('an external call', () => {
  it('is recorded with its context, its line, its answerer and how it reads', async () => {
    const { startMain, ended } = testing(fixtureBuild());
    await startMain();
    const { calls } = await ended();
    expect(
      [...calls.values()].map(({ key, by, site, answerer, words, state, outcome }) => ({
        key,
        by,
        line: site?.line,
        answerer,
        words,
        state,
        outcome,
      })),
    ).toEqual([
      {
        key: send,
        by: { job: { context: 'welcome', number: 0, attempt: 0 } },
        line: 18,
        answerer: { kind: 'standIn', host: '/pkg/host/mail.ts', standIn: 'mail' },
        words: { title: 'Mail to ada@example.com' },
        state: 'done',
        outcome: { kind: 'value', json: '{"_type":"Ok","value":{"id":1}}' },
      },
      {
        key: '/pkg/main.sent()',
        by: { start: 'main' },
        line: 25,
        answerer: { kind: 'standIn', host: '/pkg/host/mail.ts', standIn: 'mail' },
        words: undefined,
        state: 'done',
        outcome: { kind: 'value', json: '1' },
      },
      {
        key: send,
        by: { job: { context: 'welcome/1', number: 0, attempt: 1 } },
        line: 12,
        answerer: { kind: 'standIn', host: '/pkg/host/mail.ts', standIn: 'mail' },
        words: { title: 'Mail to ada@example.com' },
        state: 'done',
        outcome: { kind: 'value', json: '{"_type":"Ok","value":{"id":2}}' },
      },
    ]);
  });

  it("a library makes is told at the library's line, beside the author's line that led to it", async () => {
    const { startMain, leftToPerson, done } = testing(buildOf(mailing, [], kit));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '1' } });
    const { calls } = await leftToPerson(2);
    expect(
      [...calls.values()].map(({ site, authorSite }) => [
        [site?.module, site?.line],
        [authorSite?.module, authorSite?.line],
      ]),
    ).toEqual([
      [
        ['/lib/kit/mail', 4],
        ['/pkg/main', 4],
      ],
      // The job's call by the line its context delegated it at, not by the one `main` waits at.
      [
        ['/lib/kit/mail', 6],
        ['/pkg/main', 7],
      ],
    ]);
  });

  it("a library's job makes after a wait of its own is led to by the line that delegated it still", async () => {
    const main = program(
      runtimeImport,
      "from '/lib/kit/mail' import sentAgain",
      'live async fn main() -> Int:',
      '  await runtime.once("job") working()',
      'ista async fn working() -> Int:',
      '  await sentAgain("twice")',
    );
    const { startMain, leftToPerson, done } = testing(buildOf(main, [], kit));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '1' } });
    const { calls } = await leftToPerson(2);
    // `main` awaits what serves the job by then, and led to neither call.
    expect(
      [...calls.values()].map(({ site, authorSite }) => [site?.line, authorSite?.line]),
    ).toEqual([
      [8, 6],
      [9, 6],
    ]);
  });

  it('nobody implements is held for the person, whose answer the program gets', async () => {
    const { startMain, leftToPerson, done, ended, until } = testing(buildOf(asking));
    await startMain();
    const { calls } = await leftToPerson(1);
    expect(calls.get(1)).toMatchObject({
      toAnswer: true,
      host: undefined,
      arguments: '["How many?"]',
    });
    const onIt = await until(
      'main to wait on it',
      (viewed) => viewed.starts.get('main')?.waits.map(callAwaited)[0] === 1,
    );
    expect(onIt.starts.get('main')?.waits).toMatchObject([{ kind: 'call', call: 1 }]);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '42' } });
    const { starts, run, calls: answered } = await ended();
    expect(run?.end).toEqual({ how: 'finished' });
    expect(starts.get('main')).toMatchObject({ state: 'returned', returned: int(42) });
    expect(answered.get(1)).toMatchObject({ state: 'done', answerer: { kind: 'person' } });
  });

  it('a stand-in holds is left for the person, and answered past its module', async () => {
    const { startMain, leftToPerson, done, ended, until } = testing(fixtureBuild());
    await until('the mail to load', ({ standIns }) => standIns.has('mail'));
    await done({ kind: 'standIn', id: 'mail', command: { kind: 'hold', next: true } });
    await startMain();
    const { calls } = await leftToPerson(1);
    expect(calls.get(1)).toMatchObject({ toAnswer: true, host: '/pkg/host/mail.ts' });
    const answer = { kind: 'value', json: '{"_type":"Ok","value":{"id":7}}' } as const;
    await done({ kind: 'answer', call: 1, outcome: answer });
    const { starts } = await until(
      'main to end',
      (viewed) => viewed.starts.get('main')?.state === 'returned',
    );
    expect(starts.get('main')?.returned).toEqual(int(7));
    await done({ kind: 'stop' });
    await ended();
  });

  it("is answered with the failure its type expects, which the program's code handles", async () => {
    const { startMain, leftToPerson, done, until } = testing(fixtureBuild());
    await until('the mail to load', ({ standIns }) => standIns.has('mail'));
    await done({ kind: 'standIn', id: 'mail', command: { kind: 'hold', next: true } });
    await startMain();
    await leftToPerson(1);
    const failure = { kind: 'value', json: '{"_type":"Err","error":"bounced"}' } as const;
    await done({ kind: 'answer', call: 1, outcome: failure });
    const { starts, run } = await until(
      'main to end',
      (viewed) => viewed.starts.get('main')?.state === 'returned',
    );
    expect(starts.get('main')?.returned).toEqual(int(0));
    expect(run?.life).toBe('live');
  });

  it('is answered with a crash, which ends the run', async () => {
    const { startMain, leftToPerson, done, ended } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(1);
    await done({
      kind: 'answer',
      call: 1,
      outcome: { kind: 'crash', message: 'The line dropped.' },
    });
    const { run, starts, calls } = await ended();
    expect(run?.end).toEqual({ how: 'crashed', call: 1 });
    // The extern as its author wrote it: a person reads this, in a page and in a terminal.
    expect(starts.get('main')?.error?.message).toBe("The host's ask rejected: The line dropped.");
    expect(calls.get(1)).toMatchObject({ state: 'done', outcome: { kind: 'crash' } });
  });

  it("refuses a person's answer of the wrong shape, the call left open", async () => {
    const { startMain, leftToPerson, send: sent, view } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(1);
    const wrong = await sent({
      kind: 'answer',
      call: 1,
      outcome: { kind: 'value', json: '"many"' },
    });
    expect(wrong).toMatchObject({ kind: 'refused' });
    const noJson = await sent({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '{' } });
    expect(noJson).toMatchObject({ kind: 'refused' });
    expect(view.get().calls.get(1)?.state).toBe('open');
    expect(view.get().run?.life).toBe('live');
  });

  it("is a crash when its module's answer is of the wrong shape", async () => {
    const host = writtenHost(
      '/pkg/host/counting.ts',
      "export default { '/pkg/main.ask(String)': () => Promise.resolve('many') };",
    );
    const { startMain, ended } = testing(buildOf(asking, [host]));
    await startMain();
    const { run, calls } = await ended();
    expect(run?.end).toEqual({ how: 'crashed', call: 1 });
    const { outcome } = calls.get(1) ?? {};
    expect(outcome?.kind === 'crash' && outcome.message).toMatch(wrongOfAsk);
    expect(calls.get(1)?.answerer).toEqual({ kind: 'service', host: '/pkg/host/counting.ts' });
  });
});

describe("a module's answer no JSON holds", () => {
  const unwritable = 'JSON holds no function';
  const crashedBy = async (answer: string) => {
    const host = writtenHost(
      '/pkg/host/counting.ts',
      `export default { '/pkg/main.ask(String)': ${answer} };`,
    );
    const { startMain, ended } = testing(buildOf(asking, [host]));
    await startMain();
    const { run, calls } = await ended();
    const { outcome } = calls.get(1) ?? {};
    return { end: run?.end, message: outcome?.kind === 'crash' && outcome.message };
  };

  it.each([
    ['a promise gives', '() => Promise.resolve(() => 1)'],
    ['a resolver is given', '(question, call) => { call.resolver().resolve(() => 1); }'],
  ])('is the crash of its call, one %s', async (_, answer) => {
    const { end, message } = await crashedBy(answer);
    expect(end).toEqual({ how: 'crashed', call: 1 });
    expect(message).toContain(unwritable);
  });

  it('is the crash of its call, one a synchronous call gives', async () => {
    const host = writtenHost(
      '/pkg/host/counting.ts',
      "export default { '/pkg/main.count()': () => () => 1 };",
    );
    const counting = program('extern fn count() -> Int', 'live async fn main() -> Int: count()');
    const { startMain, ended } = testing(buildOf(counting, [host]));
    await startMain();
    const { calls } = await ended();
    expect(calls.get(1)).toMatchObject({
      state: 'done',
      outcome: { kind: 'crash', message: expect.stringContaining(unwritable) },
    });
  });
});

describe('a synchronous call a stand-in holds', () => {
  it('is refused where it is held, with why: nothing would ever wait on the hold', async () => {
    const holding = writtenHost(
      '/pkg/host/holding.ts',
      [
        'let base;',
        "export default { '/pkg/main.count()': (call) => base.hold(call) };",
        "export const playground = { id: 'holding', connect: (given) => { base = given; } };",
      ].join('\n'),
    );
    const counting = program('extern fn count() -> Int', 'live async fn main() -> Int: count()');
    const { startMain, ended } = testing(buildOf(counting, [holding]));
    await startMain();
    const { calls, run } = await ended();
    // A module's throw in a synchronous call is its module's failure, as in any run.
    expect(run?.end).toMatchObject({
      how: 'failed',
      message: expect.stringContaining('gives no future'),
    });
    expect(calls.get(1)).toMatchObject({
      state: 'done',
      toAnswer: false,
      outcome: {
        kind: 'crash',
        message: "holding held a call that gives no future, which can't be left open.",
      },
    });
  });
});

describe('a call that waits', () => {
  it('is told as left for the person where no host module implements it', async () => {
    const sending = [
      'extern live async fn send(note: String) -> Int',
      'live async fn main() -> Int: await send("hi")',
    ];
    const leftBy = async (hosts: Parameters<typeof buildOf>[1]) => {
      const { until } = testing(buildOf(program(...sending), hosts));
      const { run } = await until('it loaded', (viewed) => viewed.run?.leftToPerson !== undefined);
      return run?.leftToPerson;
    };
    const answering = writtenHost(
      '/pkg/host/sender.ts',
      "export default { '/pkg/main.send(String)': async () => 1 };",
    );
    expect(await leftBy([])).toEqual(['/pkg/main.send(String)']);
    expect(await leftBy([answering])).toEqual([]);
  });
});

describe('a time a module answers with', () => {
  it('is taken however `Time.parse` reads it: an offset to the second, a year of six digits', async () => {
    const echoing = program(
      "from '/std/time' import Time",
      'extern live async fn due(text: String) -> Time',
      'live async fn main() -> Array<Bool>:',
      '  const utc = await due("2026-12-29T10:00:00Z")',
      '  const offset = await due("2026-12-29T10:53:28+00:53:28")',
      '  const signed = await due("+002026-12-29T10:00:00Z")',
      '  [offset == utc, signed == utc]',
    );
    const module = writtenHost(
      '/pkg/host/echoing.ts',
      "export default { '/pkg/main.due(String)': async (text) => text };",
    );
    const { startMain, ended, view } = testing(buildOf(echoing, [module]));
    await startMain();
    await ended();
    const main = view.get().starts.get('main');
    expect(main?.error?.message).toBeUndefined();
    expect(main?.returned).toEqual({ kind: 'array', items: [true, true], length: 2 });
  });
});

describe('a synchronous call nobody implements', () => {
  it('refuses every start, naming it, as soon as the build is loaded', async () => {
    const { send: sent, until, view } = testing(buildOf(fixtureProgram));
    const { run } = await until('the refusal', (viewed) => viewed.run?.refused !== undefined);
    expect(run?.refused).toEqual({ unanswered: ['/pkg/main.sent()'], refusals: [] });
    const main = view.get().build?.taken?.main ?? '';
    const started = await sent({ kind: 'start', function: main, arguments: '[]' });
    expect(started).toMatchObject({ kind: 'refused' });
    expect(started.kind === 'refused' && started.why).toContain('/pkg/main.sent()');
    expect(view.get().run?.life).toBe('none');
    expect(view.get().starts.size).toBe(0);
  });
});

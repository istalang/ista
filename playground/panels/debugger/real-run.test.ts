/**
 * The page's words over a real run (playground/README.md, Page rules): one program built and run
 * through a session, a context awaiting a person's answer and a timer, then answered, and what
 * every panel says of it read through the writers the panels read: a context's name, a call's
 * arguments and answer, the variables of a line, what was returned, the call stack, and the
 * lines a replay stands on.
 *
 * The writers' own tests hold each rule on values written by hand; this holds that what a build
 * and a run really tell reaches those rules, where the first round's defects were (the
 * exploratory QA's B9 and B12).
 */

import {
  contextOf,
  functionName,
  isOfLibrary,
  modulePath,
  ownCodeShown,
  type RecordedStep,
  type Standing,
  statementsOf,
  type Viewed,
} from '@istalang/ista/playground';
import { buildOf, closedAfterEach, program } from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import { libraryWords } from '../../kit/words/library-words.ts';
import { contextOwnName, contextWords } from '../../kit/words/names.ts';
import { recordedWords } from '../../kit/words/recorded.ts';
import { futureWords } from '../../view/awaited/awaited.ts';
import { standingPlace } from '../../view/history/stack-there.ts';
import { askedWords } from '../calls/call-values.ts';
import { outcomeWords } from '../calls/outcome-words.ts';
import { shownFrame } from './frames/frame-shown.ts';

const testing = closedAfterEach(afterEach);

/** The lines of the program's own files among `steps`. */
const ownLines = (steps: readonly RecordedStep[]) =>
  statementsOf(steps).filter(({ site }) => !isOfLibrary(site.module));

/** The line each statement of `leave` is on is counted from 1, the import first. */
const leave = program(
  "from '/std/decimal' import Decimal",
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'struct LeaveRequest { employee: String, from: String, days: Int }',
  'struct Decision { by: String, approved: Bool, note: String? }',
  'type State = "approved" | "declined"',
  'struct Granted { state: State, days: Int, cost: Decimal, note: String? }',
  'extern live async fn askManager(request: LeaveRequest) -> Decision',
  'live async fn main() -> Granted:',
  '  await runtime.once("leave-sara") requestLeave(LeaveRequest{employee: "sara", from: "2026-03-09", days: 3})',
  'ista async fn requestLeave(request: LeaveRequest) -> Granted:',
  '  const reply = runtime.delegate askManager(request)',
  '  const reminder = time.delay(2d)',
  '  const decision = await reply',
  '  const state: State = "approved"',
  '  const cost: Decimal = 84.80',
  '  const granted = Granted{state, days: request.days, cost, note: decision.note}',
  '  granted',
);

/** A function's name as its author wrote it: no module's path, no type argument. */
const authored = /^(?:block in )*[\w.]+$/u;
const timerDue = /^timer, due \w{3} \d+ \w{3}, \d\d:\d\d$/u;

const context = 'context:leave-sara';
const grantedWords = 'Granted{state: "approved", days: 3, cost: 84.8, note: none}';

/** The run of `leave` up to its one call left for the person, with what reads it. */
async function awaiting() {
  const made = buildOf(leave);
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const session = testing(made);
  await session.startMain();
  await session.leftToPerson(1);
  const stepsOf = async (stream: string): Promise<readonly RecordedStep[]> =>
    (await session.done({ kind: 'steps', stream, from: 0, to: 999 })).steps;
  /** The variables of the innermost frame at the last line `stream` stands on, each as written. */
  const variables = async (stream: string, viewed: Viewed): Promise<Record<string, string>> => {
    const last = ownLines(await stepsOf(stream)).at(-1);
    const { stack } = await session.done({
      kind: 'variables',
      paths: ownCodeShown,
      stream,
      at: last?.step ?? 0,
    });
    return Object.fromEntries(
      (stack[0]?.variables ?? []).map(({ name, value }) => [
        name,
        recordedWords(value, futureWords(viewed)),
      ]),
    );
  };
  /** Answers the manager's call, leaving `note` out, and waits for `main` to return. */
  const answered = async (): Promise<Viewed> => {
    const outcome = { kind: 'value', json: '{"by":"omid","approved":true}' } as const;
    await session.done({ kind: 'answer', call: 1, outcome });
    return session.until(
      'main to return',
      ({ starts }) => starts.get('main')?.state === 'returned',
    );
  };
  return { session, described: made.interface, stepsOf, variables, answered };
}

describe('a real run, in the names the page gives', () => {
  it('names a context by the call it runs, its own name beside', async () => {
    const { session } = await awaiting();
    const sara = session.view.get().contexts.get('leave-sara');
    expect(sara && contextWords(sara)).toBe('requestLeave(sara)');
    expect(sara && contextOwnName(sara, session.view.get())).toBe('leave-sara');
  });
});

describe('a real run, in the values the page writes', () => {
  it('writes what a call passed with its name and its fields as declared', async () => {
    const { session, described } = await awaiting();
    const call = session.view.get().calls.get(1);
    expect(call && askedWords(call, described)).toBe(
      '(LeaveRequest{employee: "sara", from: "2026-03-09", days: 3})',
    );
  });

  it('writes a future held in a variable by how it stands: a call unanswered, a timer due', async () => {
    const { session, variables } = await awaiting();
    const held = await variables(context, session.view.get());
    expect(held.reminder).toMatch(timerDue);
    expect(held.reply).toBe('no answer yet');
  });

  it('writes the future of a call that was answered as answered', async () => {
    const { answered, variables } = await awaiting();
    const held = await variables(context, await answered());
    expect(held.reply).toBe('answered');
  });

  it('writes an answer with the optional it left out as none', async () => {
    const { answered, described } = await awaiting();
    const call = (await answered()).calls.get(1);
    expect(call && outcomeWords(call, described)).toBe(
      'Decision{by: "omid", approved: true, note: none}',
    );
  });

  it('writes a variable as Ista writes it: a Decimal, none, a literal, the fields as declared', async () => {
    const { answered, variables } = await awaiting();
    const held = await variables(context, await answered());
    expect(held.decision).toBe('Decision{by: "omid", approved: true, note: none}');
    expect(held.cost).toBe('84.8');
    expect(held.state).toBe('"approved"');
    expect(held.granted).toBe(grantedWords);
  });

  it('writes what a start and what a context returned the same, as the record writes it', async () => {
    const { answered, stepsOf } = await awaiting();
    const { starts, contexts } = await answered();
    const returned = (await stepsOf(context)).findLast((step) => step.kind === 'return');
    const main = starts.get('main');
    const sara = contexts.get('leave-sara');
    expect({
      record: returned?.kind === 'return' ? recordedWords(returned.value) : undefined,
      start: main?.returned === undefined ? undefined : recordedWords(main.returned),
      context: sara?.returned === undefined ? undefined : recordedWords(sara.returned),
    }).toEqual({ record: grantedWords, start: grantedWords, context: grantedWords });
  });
});

describe('a real run, in the lines a replay stands on', () => {
  it('stands once on each line a context ran, in order', async () => {
    const { answered, stepsOf } = await awaiting();
    await answered();
    const lines = ownLines(await stepsOf(context));
    expect(lines.map(({ site }) => site.line)).toEqual([10, 12, 13, 14, 15, 16, 17, 18]);
  });

  it('has at every line a stack of named frames, each the person`s with a line: a job`s holds none of the std`s serving it', async () => {
    const { answered, described, session, stepsOf } = await awaiting();
    const { starts, contexts, jobs } = await answered();
    const streams = [
      ...[...starts.keys()].map((name) => `start:${name}`),
      ...[...contexts.keys()].map((name) => `context:${name}`),
      ...jobs.keys(),
    ];
    expect(jobs.size).toBeGreaterThan(0);
    const stacks = await Promise.all(
      streams.map(async (stream) =>
        Promise.all(
          ownLines(await stepsOf(stream)).map(({ step }) =>
            session.done({ kind: 'variables', paths: ownCodeShown, stream, at: step }),
          ),
        ),
      ),
    );
    const frames = stacks.flat().flatMap(({ stack }) => stack);
    expect(frames.length).toBeGreaterThan(0);
    // The frame a line is of is the person's own.
    expect(stacks.flat().filter(({ stack }) => isOfLibrary(stack[0]?.function ?? ''))).toEqual([]);
    // A name as its author wrote it: no module's path, no type argument.
    const misnamed = frames
      .map((frame) => functionName(frame.function))
      .filter((name) => !authored.test(name));
    expect(misnamed).toEqual([]);
    const whose = frames
      .filter((frame) => isOfLibrary(frame.function))
      .map((frame) => libraryWords(modulePath(frame.function), described));
    expect(whose).toEqual([]);
  });
});

/** Two contexts, each awaiting a manager's answer to its own job, `main` awaiting both. */
const twoAsked = program(
  "from '/std/runtime' import * as runtime",
  'struct LeaveRequest { employee: String, days: Int }',
  'extern live async fn askManager(request: LeaveRequest) -> Bool',
  'live async fn main() -> Array<Bool>:',
  '  const sara = runtime.once("leave-sara") requestLeave(LeaveRequest{employee: "sara", days: 3})',
  '  const reza = runtime.once("leave-reza") requestLeave(LeaveRequest{employee: "reza", days: 5})',
  '  [await sara, await reza]',
  'ista async fn requestLeave(request: LeaveRequest) -> Bool:',
  '  const reply = runtime.delegate askManager(request)',
  '  const asked = request.days',
  '  await reply',
);
const awaitsBoth = 7;
const awaitsReply = 11;

describe('a real run a crash ended, in where each failure is shown', () => {
  /** `twoAsked` run until both managers are asked, then Sara's call crashed. */
  async function crashed() {
    const session = testing(buildOf(twoAsked));
    await session.startMain();
    const asked = await session.until('both managers to be asked', ({ calls }) =>
      [1, 2].every((call) => calls.get(call)?.toAnswer === true),
    );
    const saras = [...asked.calls.values()].find(({ by }) => contextOf(by) === 'leave-sara');
    await session.done({
      kind: 'answer',
      call: saras?.call ?? 0,
      outcome: { kind: 'crash', message: 'The line dropped.' },
    });
    const viewed = await session.ended();
    /** Where the page shows `stream` failed: the line marked, and the frame its values are of. */
    const shown = async (stream: string, standing: Standing | undefined) => {
      const failed = viewed.moments.findLast(
        (moment) => moment?.stream === stream && moment.what.kind === 'failed',
      );
      const place = standingPlace(standing, viewed.records.get(stream)?.last);
      const frame = shownFrame(
        await session.done({
          kind: 'variables',
          paths: ownCodeShown,
          stream,
          ...(place ?? { at: 0 }),
        }),
      );
      return {
        state: standing?.state,
        line: failed?.site?.line,
        frame: frame && functionName(frame.function),
        stoodAt: frame?.site?.line,
        variables: Object.fromEntries(
          (frame?.variables ?? []).map(({ name, value }) => [name, recordedWords(value)]),
        ),
      };
    };
    return { viewed, shown };
  }

  it('shows the context whose job crashed where it awaited it, with its own values', async () => {
    const { viewed, shown } = await crashed();
    expect(await shown('context:leave-sara', viewed.contexts.get('leave-sara'))).toMatchObject({
      state: 'failed',
      line: awaitsReply,
      frame: 'requestLeave',
      stoodAt: awaitsReply,
      variables: { request: 'LeaveRequest{employee: "sara", days: 3}', asked: '3' },
    });
  });

  it('shows the start that made its calls where it awaited its contexts, not in a job of another', async () => {
    const { viewed, shown } = await crashed();
    expect(await shown('start:main', viewed.starts.get('main'))).toMatchObject({
      state: 'failed',
      line: awaitsBoth,
      frame: 'main',
      stoodAt: awaitsBoth,
    });
  });
});

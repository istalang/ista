/**
 * The code's marks over a real run (line-marks.ts): one program built and run through a session, a
 * start awaiting a context that awaits a person's answer, and at every place of it what the page
 * writes beside its lines held against what the record says stood there.
 *
 * A place shows the run as it was then, where a statement's `changed` is told whole with the
 * statement, also what it wrote steps later, once the wait on its line was answered.
 */

import {
  ownCodeShown,
  type Position,
  type RecordedStep,
  statementsOf,
} from '@istalang/ista/playground';
import { buildOf, closedAfterEach, program } from '@istalang/ista/playground/testing/run';
import { afterEach, expect, it } from 'vitest';
import { lineStepOf } from '../../view/history/line-stood.ts';
import type { StepsRead } from '../../view/history/steps-read.ts';
import { lookedMarks } from './line-marks.ts';

const testing = closedAfterEach(afterEach);

/** The line each statement is on is counted from 1, the import first. */
const leave = program(
  "from '/std/runtime' import * as runtime",
  'struct Decision { by: String, approved: Bool }',
  'extern live async fn askManager(days: Int) -> Decision',
  'live async fn main() -> Int:',
  '  const given = await runtime.once("leave-sara") requestLeave(3)',
  '  given + 1',
  'ista async fn requestLeave(days: Int) -> Int:',
  '  const doubled = days * 2',
  '  const decision = await runtime.delegate askManager(days)',
  '  const total = doubled + 1',
  '  total',
);

/** `leave` run to its end, the manager's call answered by the person. */
async function ranToItsEnd() {
  const made = buildOf(leave);
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const session = testing(made);
  await session.startMain();
  await session.leftToPerson(1);
  const outcome = { kind: 'value', json: '{"by":"omid","approved":true}' } as const;
  await session.done({ kind: 'answer', call: 1, outcome });
  const viewed = await session.until('the return of main told as a moment', ({ moments }) =>
    moments.some((each) => each?.stream === 'start:main' && each.what.kind === 'returned'),
  );
  const read: StepsRead = async (stream, from, to) =>
    (await session.done({ kind: 'steps', stream, from, to })).steps;
  return { session, viewed, read };
}

/** The names the page writes beside `line`, of the values `steps` say it changed. */
function writtenBeside(steps: readonly RecordedStep[], module: string, line: number): string[] {
  const { byModule } = lookedMarks(steps, undefined, () => 'a future');
  const written = byModule.get(module)?.values.get(line) ?? [];
  return written.map((value) => value.slice(0, value.indexOf(' = ')));
}

type Ran = Awaited<ReturnType<typeof ranToItsEnd>>;

/**
 * What the page writes beside the lines of a frame still on the stack at `place` that the frame
 * does not hold there yet, each said in words; none where the place stands at no step.
 */
async function writtenEarly({ session, viewed, read }: Ran, place: Position): Promise<string[]> {
  const moment = viewed.moments[place.moment];
  const step = place.step ?? moment?.step;
  if (moment === undefined || step === undefined) {
    return [];
  }
  // As the page reads them (frame/code/code-looked.ts): the stream's steps up to the place,
  // and its stack at the line the place stands on.
  const steps = await read(moment.stream, 0, step);
  const at = await lineStepOf(viewed, place, read);
  const { stack } = await session.done({
    kind: 'variables',
    paths: ownCodeShown,
    stream: moment.stream,
    at: at ?? step,
  });
  return statementsOf(steps).flatMap(({ frame, site }) => {
    // A frame that returned by then is no more on the stack: its lines keep what they wrote.
    const held = stack.find((each) => each.frame === frame);
    const holds = new Set(
      held?.variables.flatMap(({ name, value }) =>
        typeof value === 'object' && value?.kind === 'absent' ? [] : [name],
      ),
    );
    const notYet =
      held === undefined
        ? []
        : writtenBeside(steps, site.module, site.line).filter((name) => !holds.has(name));
    return notYet.map(
      (name) =>
        `at the ${moment.what.kind} of ${moment.stream} (moment ${place.moment}, step ${step}): ` +
        `line ${site.line} says ${name}, which the frame does not hold yet`,
    );
  });
}

it('writes beside a line only a value its frame held at the place looked at', async () => {
  const ran = await ranToItsEnd();
  const { session, viewed } = ran;
  const { stretches } = await session.done({ kind: 'places', after: -1, paths: ownCodeShown });
  const run = viewed.run?.run ?? 0;
  const places = stretches.flatMap((stretch) => stretch.places).map((place) => ({ ...place, run }));
  // The walk crosses every stream, the context's job among them, and stands on the await of each
  // before it was answered.
  expect(new Set(places.map(({ moment }) => viewed.moments[moment]?.stream))).toEqual(
    new Set(['start:main', 'context:leave-sara', 'job:0:0:leave-sara']),
  );
  const early = await Promise.all(places.map((place) => writtenEarly(ran, place)));
  expect([...new Set(early.flat())]).toEqual([]);
});

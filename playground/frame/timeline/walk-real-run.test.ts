/**
 * The walk over a real run (position-walk.ts): one program built and run through a session, a
 * start awaiting a context that awaits a person's answer, then every place walked back from the
 * present, and what the page shows of the code at each (../../view/history/line-marks.ts) held
 * against what the record says stood there.
 *
 * The walk's own tests hold its order on moments written by hand; this holds that a place shows
 * the run as it was then, where a statement's `changed` is told whole with the statement, also
 * what it wrote steps later, once the wait on its line was answered.
 */

import type { Position, RecordedStep, Viewed } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import { closedAfterEach } from '../../../src/playground/session/record/statement-record.test-kit.ts';
import { buildOf, program } from '../../../src/playground/testing/fixture.test-kit.ts';
import { lookedMarks } from '../../view/history/line-marks.ts';
import { lineStepOf } from '../../view/history/line-stood.ts';
import { linesOf, type StepsRead } from '../../view/history/steps-read.ts';
import { placeBefore } from './position-walk.ts';

const testing = closedAfterEach();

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

/** Every place from the present back to the first thing that happened, the latest first. */
async function placesBack(viewed: Viewed, read: StepsRead): Promise<readonly Position[]> {
  const places: Position[] = [];
  const walk = { read, throughLibraries: false };
  let place = await placeBefore(viewed, undefined, walk);
  while (place !== undefined) {
    places.push(place);
    // biome-ignore lint/performance/noAwaitInLoops: each place is found from the one after it.
    place = await placeBefore(viewed, place, walk);
  }
  return places;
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
  // As the page reads them (view/history/code-looked.ts): the stream's steps up to the place,
  // and its stack at the line the place stands on.
  const steps = await read(moment.stream, 0, step);
  const at = await lineStepOf(viewed, place, read);
  const { stack } = await session.done({
    kind: 'variables',
    stream: moment.stream,
    at: at ?? step,
  });
  return linesOf(steps).flatMap(({ frame, site }) => {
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
  const { viewed, read } = ran;
  const places = await placesBack(viewed, read);
  // The walk crosses both streams, and stands on the await of each before it was answered.
  expect(new Set(places.map(({ moment }) => viewed.moments[moment]?.stream))).toEqual(
    new Set(['start:main', 'context:leave-sara']),
  );
  const early = await Promise.all(places.map((place) => writtenEarly(ran, place)));
  expect([...new Set(early.flat())]).toEqual([]);
});

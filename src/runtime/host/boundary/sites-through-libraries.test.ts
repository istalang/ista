/**
 * The line that really ran where what happened was made inside a library (instance-state.ts
 * `Site`): the library's own, saying so, for an extern a library calls and a wait parked inside
 * a library, in live code and in a context; and a release build, which keeps no lines, so every site is none while its host still
 * hears the same calls, waits and commits, told apart by the Definition's mark alone.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { encodedFiles } from '../../../compiler/compile.test-kit.ts';
import { lines } from '../../../compiler/parser/parse.test-kit.ts';
import { hearing } from '../../observer/observer.test-kit.ts';
import type { Commit } from '../../observer/observer.ts';
import type { Site } from '../../observer/sites.ts';
import type { Wait } from '../../observer/waits.ts';
import type { Admit } from '../driving/world-driving.ts';
import { pacedTest } from '../entries/paced-run.test-kit.ts';
import type { HostCall, HostExterns, HostResolver } from './host-natives.ts';

const library = lines(
  runtimeImport,
  "from '/std/time' import * as time",
  'extern fn stamp(text: String) -> Int',
  'extern live async fn send(text: String) -> String',
  'fn stamped(text: String) -> Int: stamp(text)',
  'async fn paused():',
  '  await time.delay(1s)',
  'live async fn asked(text: String) -> String:',
  '  await send(text)',
);

const program = encodedFiles({
  main: lines(
    runtimeImport,
    "from '/lib/kit/api' import stamped, paused, asked",
    'ista async fn order() -> Int:',
    '  await paused()',
    '  stamped("in a context")',
    'live async fn main() -> String:',
    '  _ = stamped("in live code")',
    '  _ = await runtime.once("k") order()',
    '  await asked("held")',
  ),
  '/lib/kit/api': library,
});

/** A site as its function and place, a library's saying so, or none. */
const at = (site: Site | undefined) =>
  site &&
  `${site.function} ${site.module}:${String(site.line)}:${String(site.column)}${site.whose === 'author' ? '' : ` ${site.whose}`}`;

/** A wait as its kind, where the program's code stands at it, and the extern's key for a call's. */
const placed = (wait: Wait) => [wait.kind, at(wait.site), wait.kind === 'call' ? wait.extern : ''];

/** What a host hears of one run of the program to its end, built for release or not. */
async function heard(release: boolean) {
  const calls: (readonly [string, string | undefined, string | undefined])[] = [];
  const commits: Commit[] = [];
  const waits: unknown[] = [];
  let held: HostResolver | undefined;
  const externs: HostExterns = {
    '/lib/kit/api.stamp(String)': (text: string, call: HostCall) => {
      calls.push([text, at(call.site()), at(call.authorSite())]);
      return 0n;
    },
    '/lib/kit/api.send(String)': (text: string, call: HostCall) => {
      calls.push([text, at(call.site()), at(call.authorSite())]);
      held = call.resolver();
    },
  };
  const observer = hearing({
    committed: (commit) => commits.push(commit),
    waiting: (_, where) => waits.push(where.map(placed)),
  });
  const { run, ends } = pacedTest(program, { externs, observer }, release);
  run.start('main');
  // The context's timer, then the answer the library's call waits for.
  const steps = [
    () => {
      for (const timer of run.timers()) {
        run.fire(timer);
      }
    },
    () => held?.resolve('x'),
  ];
  const admit: Admit = () => {
    const step = steps.shift();
    step?.();
    return Promise.resolve(step === undefined ? 'idle' : undefined);
  };
  await run.drive(admit);
  const own = commits.filter((commit) => commit.own);
  return { calls, waits, ends, own: own.map(({ waits: where }) => where.map(placed)) };
}

describe("where the program's code stood, inside a library", () => {
  it("is the library's own line for an extern the library calls, beside its author's nearest", async () => {
    const { calls, ends } = await heard(false);
    expect([...ends]).toEqual([['main', 'finished']]);
    expect(calls).toEqual([
      [
        'in live code',
        '/lib/kit/api.stamped /lib/kit/api:5:34 library',
        '/pkg/main.main /pkg/main:7:7',
      ],
      [
        'in a context',
        '/lib/kit/api.stamped /lib/kit/api:5:34 library',
        '/pkg/main.order /pkg/main:5:3',
      ],
      ['held', '/lib/kit/api.asked /lib/kit/api:9:9 library', '/pkg/main.main /pkg/main:9:9'],
    ]);
  });

  it("is the library's own line, for a wait parked inside it", async () => {
    const { waits, own } = await heard(false);
    expect(own).toEqual([
      [['timer', '/lib/kit/api.paused<#/std/prelude.Ista<>> /lib/kit/api:7:3 library', '']],
      [],
    ]);
    expect(waits.at(-2)).toEqual([
      ['call', '/lib/kit/api.asked /lib/kit/api:9:3 library', '/lib/kit/api.send(String)'],
    ]);
  });

  it('is none in a release build, whose host hears the same calls, waits and commits', async () => {
    const [debug, release] = [await heard(false), await heard(true)];
    const unplaced = (each: readonly unknown[]) => [each[0], undefined, ...each.slice(2)];
    const calledUnplaced = ([text]: readonly unknown[]) => [text, undefined, undefined];
    expect([...release.ends]).toEqual([['main', 'finished']]);
    expect(release.calls).toEqual(debug.calls.map(calledUnplaced));
    expect(release.own).toEqual(debug.own.map((where) => where.map(unplaced)));
    expect(release.waits).toEqual(
      (debug.waits as (readonly unknown[])[][]).map((where) => where.map(unplaced)),
    );
  });
});

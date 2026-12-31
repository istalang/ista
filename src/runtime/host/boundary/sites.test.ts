/**
 * Where a host is told something happened (observer/sites.ts `Site`): the nearest line of the
 * program's own code, the line that really ran: its author's for an extern call it makes, a
 * library's, saying so, for a log record made inside the library and a call the library delegates, which the job link ties to its `delegate` (`HostCall.job`,
 * `RunObserver.delegated`).
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { encodedFiles } from '../../../compiler/compile.test-kit.ts';
import { lines } from '../../../compiler/parser/parse.test-kit.ts';
import type { LogRecord } from '../../instance-state.ts';
import type { Delegation, JobLink } from '../../observer/jobs.ts';
import { hearing } from '../../observer/observer.test-kit.ts';
import type { Site } from '../../observer/sites.ts';
import { byClockAndHost } from '../driving/world-driving.ts';
import { pacedTest } from '../entries/paced-run.test-kit.ts';
import type { HostCall, HostExterns } from './host-natives.ts';

const library = lines(
  runtimeImport,
  "from '/std/log' import * as log",
  'extern live async fn send(text: String) -> String',
  'fn noted(text: String):',
  '  log.info(text)',
  'ista async fn sent(text: String) -> String:',
  '  await runtime.delegate send(text)',
);

const program = encodedFiles({
  main: lines(
    runtimeImport,
    "from '/lib/kit/api' import noted, sent",
    'extern fn stamp(text: String) -> Int',
    'ista async fn order() -> String:',
    '  noted("in a context")',
    '  await sent("hello")',
    'live async fn main() -> String:',
    '  _ = stamp("direct")',
    '  noted("in live code")',
    '  await runtime.once("k") order()',
  ),
  '/lib/kit/api': library,
});

/** A place in the library's module, as a site states it: a library's line. */
const kit = (line: number, column: number) =>
  ({ module: '/lib/kit/api', line, column, whose: 'library' }) as const;

/** A place in the program's `main` module, as a site states it. */
const main = (line: number, column: number) =>
  ({ module: '/pkg/main', line, column, whose: 'author' }) as const;

interface Called {
  readonly key: string;
  readonly site: Site | undefined;
  readonly authorSite: Site | undefined;
  readonly job: JobLink | undefined;
}

/** What a host hears of one run of the program to its end. */
async function heard() {
  const calls: Called[] = [];
  const logs: LogRecord[] = [];
  const delegations: Delegation[] = [];
  const told = (key: string, call: HostCall) =>
    calls.push({ key, site: call.site(), authorSite: call.authorSite(), job: call.job() });
  const externs: HostExterns = {
    '/pkg/main.stamp(String)': (_: string, call: HostCall) => BigInt(told('stamp', call)),
    '/lib/kit/api.send(String)': (text: string, call: HostCall) => {
      told('send', call);
      return Promise.resolve(text);
    },
  };
  const { run, ends, logged } = pacedTest(program, {
    externs,
    observer: hearing({ delegated: (delegation) => delegations.push(delegation) }),
    reports: { logs: (records) => logs.push(...records), panicked: () => undefined },
  });
  run.start('main');
  await run.drive(byClockAndHost());
  return { calls, logs: [...logged, ...logs], delegations, ends };
}

describe("where the program's code stood", () => {
  it('is the line of an extern call, with its function', async () => {
    const { calls, ends } = await heard();
    expect([...ends]).toEqual([['main', 'finished']]);
    expect(calls.find(({ key }) => key === 'stamp')).toEqual({
      key: 'stamp',
      site: { function: '/pkg/main.main', ...main(8, 7) },
      authorSite: { function: '/pkg/main.main', ...main(8, 7) },
      job: undefined,
    });
  });

  it("is the library's own line for a log record a library makes, in live code and in a context", async () => {
    const { logs } = await heard();
    expect(logs.map(({ message, site }) => [message, site])).toEqual([
      ['in live code', { function: '/lib/kit/api.noted', ...kit(5, 3) }],
      ['in a context', { function: '/lib/kit/api.noted', ...kit(5, 3) }],
    ]);
  });

  it("is the library's line of the delegate and of the job's call, for a call a library delegates, its author's line the delegate's alone", async () => {
    const { calls, delegations } = await heard();
    const send = calls.find(({ key }) => key === 'send');
    // The job runs as live code of the loop serving it: the block the library gave `delegate`.
    expect(send).toEqual({
      key: 'send',
      site: { function: '/lib/kit/api.sent.lambda', ...kit(7, 26) },
      // Nothing of the author's led to it in the run serving the job: the `delegate`'s says it.
      authorSite: undefined,
      job: { kind: 'job', instance: 'k', job: 0, attempt: 0 },
    });
    expect(delegations).toEqual([
      {
        instance: 'k',
        job: 0,
        site: { function: '/lib/kit/api.sent', ...kit(7, 9) },
        authorSite: { function: '/pkg/main.order', ...main(6, 9) },
      },
    ]);
  });
});

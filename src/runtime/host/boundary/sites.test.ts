/**
 * Where a host is told something happened (instance-state.ts `Site`): the nearest line of the
 * program's author's own code, for an extern call, a log record made inside a library, and a call
 * a library delegates, which the job link ties to its `delegate` (`HostCall.job`,
 * `HostReports.delegated`).
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { encodedFiles } from '../../../compiler/compile.test-kit.ts';
import { lines } from '../../../compiler/parser/parse.test-kit.ts';
import { keyedTablesOf } from '../../../definition/run/program-identity.ts';
import { stdNatives } from '../../../stdlib/natives.ts';
import { ManualClock } from '../../clock.ts';
import type { Delegation, JobLink, LogRecord, Site } from '../../instance-state.ts';
import { paceLive } from '../../program.ts';
import { compiledInProcess } from '../../run/compiled/in-process.ts';
import { testSeed } from '../../runtime.test-kit.ts';
import { byClockAndHost } from '../driving/world-driving.ts';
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

interface Called {
  readonly key: string;
  readonly site: Site | undefined;
  readonly job: JobLink | undefined;
}

/** What a host hears of one run of the program to its end. */
async function heard() {
  const calls: Called[] = [];
  const logs: LogRecord[] = [];
  const delegations: Delegation[] = [];
  const told = (key: string, call: HostCall) =>
    calls.push({ key, site: call.site(), job: call.job() });
  const externs: HostExterns = {
    '/pkg/main.stamp(String)': (_: string, call: HostCall) => BigInt(told('stamp', call)),
    '/lib/kit/api.send(String)': (text: string, call: HostCall) => {
      told('send', call);
      return Promise.resolve(text);
    },
  };
  const ends: string[] = [];
  const run = paceLive(
    keyedTablesOf(program),
    {
      natives: stdNatives,
      clock: new ManualClock(),
      seed: testSeed,
      externs,
      sited: true,
      reports: {
        logs: (records) => logs.push(...records),
        panicked: () => undefined,
        delegated: (delegation) => delegations.push(delegation),
      },
    },
    { code: compiledInProcess(program.definition) },
    { ended: (_, end) => ends.push(end.kind), logged: (record) => logs.push(record) },
  );
  run.start('main');
  await run.drive(byClockAndHost());
  return { calls, logs, delegations, ends };
}

describe("where the author's code stood", () => {
  it('is the line of an extern call, with its function', async () => {
    const { calls, ends } = await heard();
    expect(ends).toEqual(['finished']);
    expect(calls.find(({ key }) => key === 'stamp')).toEqual({
      key: 'stamp',
      site: { function: '/pkg/main.main', location: '/pkg/main:8:7' },
      job: undefined,
    });
  });

  it("is the caller's line for a log record a library makes, in live code and in a context", async () => {
    const { logs } = await heard();
    expect(logs.map(({ message, site }) => [message, site])).toEqual([
      ['in live code', { function: '/pkg/main.main', location: '/pkg/main:9:3' }],
      ['in a context', { function: '/pkg/main.order', location: '/pkg/main:5:3' }],
    ]);
  });

  it('is the line that led to the delegate, for a call a library delegates', async () => {
    const { calls, delegations } = await heard();
    const send = calls.find(({ key }) => key === 'send');
    // The job runs as live code of the loop serving it, under no frame of the author's.
    expect(send).toEqual({ key: 'send', site: undefined, job: { instance: 'k', job: 0 } });
    expect(delegations).toEqual([
      {
        instance: 'k',
        job: 0,
        site: { function: '/pkg/main.order', location: '/pkg/main:6:9' },
      },
    ]);
  });
});

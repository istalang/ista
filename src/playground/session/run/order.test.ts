/**
 * The run's one order of the calls asked and the lines logged (run-kept.ts `order`), which a page
 * lists both by: as written, in a start's live code and in a context's, whose lines are heard at
 * its commit and whose calls are a job's.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import type { Viewed } from '../../page/view.ts';
import { writtenHost } from '../../testing/fixture.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach } from '../record/statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** A database that answers each statement at once, and lists it in Logs. */
const database = () =>
  writtenHost(
    '/pkg/host/database.ts',
    [
      'let base;',
      "export default { '/pkg/main.run(String)': (sql, call) => {",
      "  base.describe(call, { title: sql, noun: 'statement', listed: 'logs' });",
      '  return Promise.resolve(1n);',
      '} };',
      "export const playground = { id: 'database', connect: (given) => { base = given; } };",
    ].join('\n'),
  );

const head = [
  "from '/std/log' import * as log",
  runtimeImport,
  'extern live async fn run(sql: String) -> Int',
];

/** What was logged and what was run, each by its words, in the run's order. */
function ordered({ logs, calls }: Pick<Viewed, 'logs' | 'calls'>): readonly string[] {
  const told = [
    ...logs.map(({ order, text }) => ({ order, words: text })),
    ...[...calls.values()].map(({ order, words }) => ({ order, words: words?.title ?? '' })),
  ];
  return told.toSorted((one, other) => one.order - other.order).map(({ words }) => words);
}

describe('the order of calls asked and lines logged', () => {
  it("is the order a start's live code wrote them in", async () => {
    const session = testing(
      buildOf(
        program(
          ...head,
          'live async fn main() -> Int:',
          '  log.info("before")',
          '  const one = await run("select 1")',
          '  log.info("between")',
          '  const two = await run("select 2")',
          '  log.info("after")',
          '  one + two',
        ),
        [database()],
      ),
    );
    await session.startMain();
    const over = await session.ended();
    expect(ordered(over)).toEqual(['before', 'select 1', 'between', 'select 2', 'after']);
    // A call keeps its number as its standing changes: asked, answered, passed.
    expect([...over.calls.values()].map(({ order }) => order)).toEqual([2, 4]);
  });

  it("is the order a context's code wrote them in, its lines heard at its commits", async () => {
    const session = testing(
      buildOf(
        program(
          ...head,
          'ista async fn purchase() -> Int:',
          '  log.info("buying")',
          '  const one = await runtime.delegate run("select 1")',
          '  log.info("bought")',
          '  const two = await runtime.delegate run("update 2")',
          '  log.info("done")',
          '  one + two',
          'live async fn main() -> Int:',
          '  await runtime.once("k") purchase()',
        ),
        [database()],
      ),
    );
    await session.startMain();
    expect(ordered(await session.ended())).toEqual([
      'buying',
      'select 1',
      'bought',
      'update 2',
      'done',
    ]);
  });
});

/**
 * The call stack at each line a stream ran, through a session: a page stands on lines alone
 * (playground/frame/timeline/replay-steps.ts), and at every one of them the frames under it are
 * all there, the library's between a block of the person's code and the function that led to it.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { buildOf, program } from '../../testing/fixture.test-kit.ts';
import { closedAfterEach } from './statement-record.test-kit.ts';

const testing = closedAfterEach();

const main = '/pkg/main.main';

const ordering = program(
  "from '/std/log' import * as log",
  runtimeImport,
  'struct Receipt { id: Int }',
  'extern live async fn charge(customer: String, amount: Int) -> Result<Receipt, String>',
  'ista async fn order(customer: String, amount: Int) -> String:',
  '  match await runtime.delegate charge(customer, amount):',
  '    case Ok(receipt):',
  '      const paid = receipt.id',
  '      `paid as ${paid}`',
  '    case Err(error): `not paid: ${error}`',
  'live async fn main() -> String:',
  '  log.info("An order came in.")',
  '  await runtime.once("order-1") order("ada@example.com", 42)',
);

describe('the call stack at a line', () => {
  it('reaches down to what was started, the library frames a block was called through kept', async () => {
    const session = testing(buildOf(ordering));
    await session.startMain();
    await session.leftToPerson(1);
    const paid = { kind: 'value', json: '{"_type":"Ok","value":{"id":7}}' } as const;
    await session.done({ kind: 'answer', call: 1, outcome: paid });
    await session.until('main to return', ({ starts }) => starts.get('main')?.state === 'returned');
    const stream = 'start:main';
    const { steps } = await session.done({ kind: 'steps', stream, from: 0, to: 99 });
    const lines = steps.filter(({ kind }) => kind === 'statement');
    const stacks = await Promise.all(
      lines.map(({ step }) => session.done({ kind: 'variables', stream, at: step })),
    );
    for (const { stack } of stacks) {
      expect(stack.at(-1)).toMatchObject({ function: main, whose: 'author' });
      expect(stack[0]?.site).toBeDefined();
    }
    // The block `delegate` runs: the person's code, called through the runtime's own frames.
    const inBlock = stacks.find(({ stack }) => stack[0]?.function === '/pkg/main.order.lambda');
    expect(inBlock?.stack.slice(1, -1).every(({ whose }) => whose === 'std')).toBe(true);
    expect(inBlock?.stack.length).toBeGreaterThan(2);
  });
});

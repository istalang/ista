/**
 * The futures of contexts a start holds in its variables, over a real run of the Leave example's
 * shape (the final QA's B3 and W5): each names its own context, awaited or not, and says what
 * that one returned once it has.
 */

import type { Viewed } from '@istalang/ista/playground';
import { ownCodeShown } from '@istalang/ista/playground';
import { buildOf, closedAfterEach, program } from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import { recordedWords } from '../../kit/words/recorded.ts';
import { futureWords } from '../../view/awaited/awaited.ts';

const testing = closedAfterEach(afterEach);

const leave = program(
  "from '/std/runtime' import * as runtime",
  'extern live async fn askManager(employee: String) -> Bool',
  'live async fn main() -> Array<String>:',
  '  const sara = runtime.once("leave-sara") requestLeave("sara")',
  '  const reza = runtime.once("leave-reza") requestLeave("reza")',
  '  [await sara, await reza]',
  'ista async fn requestLeave(employee: String) -> String:',
  '  const approved = await runtime.delegate askManager(employee)',
  '  if approved: "approved" else: "declined"',
);

/** The run with both contexts awaiting their manager, and `main`'s variables as the page writes them. */
async function bothAwaiting() {
  const session = testing(buildOf(leave));
  await session.startMain();
  await session.leftToPerson(2);
  const variables = async (viewed: Viewed): Promise<Record<string, string>> => {
    const { steps } = await session.done({ kind: 'steps', stream: 'start:main', from: 0, to: 999 });
    const last = steps.findLast((step) => step.kind === 'statement');
    const { stack } = await session.done({
      kind: 'variables',
      paths: ownCodeShown,
      stream: 'start:main',
      at: last?.step ?? 0,
    });
    // `main`'s stream runs its contexts' first stretch too: its own frame is the outermost.
    return Object.fromEntries(
      (stack.at(-1)?.variables ?? []).map(({ name, value }) => [
        name,
        recordedWords(value, futureWords(viewed)),
      ]),
    );
  };
  return { session, variables };
}

describe('the futures of contexts a start holds', () => {
  it('each names its own context, the one awaited too', async () => {
    const { session, variables } = await bothAwaiting();
    expect(await variables(session.view.get())).toMatchObject({
      sara: 'context leave-sara, no answer yet',
      reza: 'context leave-reza, no answer yet',
    });
  });

  it('says what its context returned, once it has', async () => {
    const { session, variables } = await bothAwaiting();
    const returned = ({ starts }: Viewed) => starts.get('main')?.state === 'returned';
    const open = ({ calls }: Viewed) => [...calls.values()].find(({ state }) => state === 'open');
    let viewed = session.view.get();
    // A call is asked again when its context runs on from a save, so each is answered as it stands.
    while (!returned(viewed)) {
      const call = open(viewed);
      if (call !== undefined) {
        // biome-ignore lint/performance/noAwaitInLoops: each answer leads to the next call.
        await session.done({
          kind: 'answer',
          call: call.call,
          outcome: { kind: 'value', json: 'true' },
        });
      }
      viewed = await session.until(
        'a call to answer, or main to return',
        (now) => returned(now) || open(now) !== undefined,
      );
    }
    expect(await variables(viewed)).toMatchObject({
      sara: 'context leave-sara, returned "approved"',
      reza: 'context leave-reza, returned "approved"',
    });
  });
});

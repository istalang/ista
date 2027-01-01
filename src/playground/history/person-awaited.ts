/**
 * The person's call a start or a context waits for (docs/arch/playground.md, Stepping): what ends a
 * step of it, said by the session as it ends one and by a page as it names the context to go to.
 *
 * - **Its own waits hold a step back only together:** a timer beside a call may go, and it goes on.
 * - **Through the contexts it awaits, any call of the person's is enough,** whatever timer stands
 *   beside it: a context reminded for ever of a question would run the clock on for ever, for a
 *   step of somebody who waits for its answer.
 */

import { type Awaited, callAwaited } from '../protocol/awaited.ts';
import type { EventOf } from '../protocol/page-events.ts';
import { type RanBy, streamOf } from '../protocol/ran-by.ts';

type Call = Pick<EventOf<'call'>, 'call' | 'state' | 'toAnswer' | 'host' | 'by'>;

/** A stand-in, as it says whether something of its own waits for the person. */
export interface Asking {
  readonly host: string;
  readonly needsPerson: boolean;
}

/**
 * Whether `call`, while it is open, is the person's to end: left for them to answer, or of a host
 * whose stand-in, one of `standIns`, waits for them. Any other its module answers by itself.
 */
export const isPersons = (
  { toAnswer, host }: Pick<Call, 'toAnswer' | 'host'>,
  standIns: readonly Asking[],
): boolean => toAnswer || standIns.some((each) => each.needsPerson && each.host === host);

/** What of a run says what waits for whom. */
interface Waiting {
  readonly awaitedBy: (of: RanBy) => readonly Awaited[];
  readonly calls: ReadonlyMap<number, Call>;
  readonly standIns: readonly Asking[];
}

/** The first of the person's calls that `awaited`, what a context reached by `within` waits for, leads to. */
function callIn(awaited: Awaited, waiting: Waiting, within: readonly string[]): Call | undefined {
  if (awaited.kind === 'instance') {
    return callBeneath({ context: awaited.instance }, waiting, within);
  }
  const open = callAwaited(awaited);
  const call = open === undefined ? undefined : waiting.calls.get(open);
  return call?.state === 'open' && isPersons(call, waiting.standIns) ? call : undefined;
}

/** The first of the person's calls that `of`, awaited by another, waits for. */
function callBeneath(of: RanBy, waiting: Waiting, within: readonly string[]): Call | undefined {
  const name = streamOf(of);
  // Contexts that wait for each other wait for no person.
  if (within.includes(name)) {
    return undefined;
  }
  for (const awaited of waiting.awaitedBy(of)) {
    const call = callIn(awaited, waiting, [...within, name]);
    if (call !== undefined) {
      return call;
    }
  }
  return undefined;
}

/** The call of the person's that holds back a step of `of` (the banner); none where none does. */
export function personAwaited(of: RanBy, waiting: Waiting): Call | undefined {
  const calls = waiting.awaitedBy(of).map((each) => callIn(each, waiting, [streamOf(of)]));
  return calls.every((call) => call !== undefined) ? calls[0] : undefined;
}

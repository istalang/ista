/**
 * How a session words a command's answer (protocol/page-commands.ts `Answered`): done with what
 * it gives, or refused, written by the protocol's `refused` as a transport's refusal is.
 */

import { refused } from '../../protocol/page-commands.ts';

export const done = <Result>(result: Result) => ({ kind: 'done', result }) as const;

/** `held` as a command's result, refused as `why` says where nothing is held of what it asked. */
export const heldOr = <Held>(held: Held | undefined, why: string) =>
  held === undefined ? refused(why) : done(held);

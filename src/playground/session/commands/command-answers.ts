/** How a session words a command's answer (protocol/page-commands.ts `Answered`), in one place. */

import { refused } from '../../protocol/page-commands.ts';

export const done = <Result>(result: Result) => ({ kind: 'done', result }) as const;

/** `held` as a command's result, refused as `why` says where nothing is held of what it asked. */
export const heldOr = <Held>(held: Held | undefined, why: string) =>
  held === undefined ? refused(why) : done(held);

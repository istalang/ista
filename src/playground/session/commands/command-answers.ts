/** How a session words a command's answer (protocol/page-commands.ts `Answered`), in one place. */

export const done = <Result>(result: Result) => ({ kind: 'done', result }) as const;

export const refused = (why: string) => ({ kind: 'refused', why }) as const;

/** `held` as a command's result, refused as `why` says where nothing is held of what it asked. */
export const heldOr = <Held>(held: Held | undefined, why: string) =>
  held === undefined ? refused(why) : done(held);

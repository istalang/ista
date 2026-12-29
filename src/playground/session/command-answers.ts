/** How a session words a command's answer (protocol/page-commands.ts `Answered`), in one place. */

import type { CommandKind, Commands } from '../protocol/page-commands.ts';

/** A command of kind `Kind`, as a page sends it. */
export type CommandOf<Kind extends CommandKind> = {
  readonly kind: Kind;
} & Commands[Kind]['command'];

export const done = <Result>(result: Result) => ({ kind: 'done', result }) as const;

export const refused = (why: string) => ({ kind: 'refused', why }) as const;

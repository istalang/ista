/**
 * The commands a session only passes on (docs/work/playground/design.md §3): what its shell
 * alone can do (a build of the open texts, another example, a source file's text). A session
 * whose shell has no such part refuses the command, saying so.
 */

import { thrownMessage } from '../../foundation/structures/thrown.ts';
import type { Answered, CommandOf, Commands } from '../protocol/page-commands.ts';
import { done, refused } from './command-answers.ts';

type ShellKind = 'build' | 'example' | 'source';

/** What its shell alone can do for a session: each command it takes, answered or thrown. */
export type Shell = {
  readonly [Kind in ShellKind]?: (
    command: Commands[Kind]['command'],
  ) => Promise<Commands[Kind]['result']> | Commands[Kind]['result'];
};

/** The command `command` done by `shell`; refused where it has no such part, or as it threw. */
export async function doneByShell<Kind extends ShellKind>(
  shell: Shell | undefined,
  command: CommandOf<Kind>,
): Promise<Answered<Kind>> {
  const handler = shell?.[command.kind];
  if (handler === undefined) {
    return refused(`This playground takes no '${command.kind}'.`);
  }
  try {
    return done(await handler(command));
  } catch (error) {
    return refused(thrownMessage(error));
  }
}

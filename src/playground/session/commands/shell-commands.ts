/**
 * The commands a session only passes on (docs/arch/playground.md): what its shell
 * alone can do (a build of the open texts, another example, a source file's text). A session
 * whose shell has no such part refuses the command, saying so.
 */

import type { Answered, CommandOf, Commands } from '../../protocol/page-commands.ts';
import { refused } from '../../protocol/page-commands.ts';
import { done } from './command-answers.ts';

type ShellKind = 'build' | 'example' | 'source';

/** What its shell alone can do for a session: each command it takes, answered or thrown. */
export type Shell = {
  readonly [Kind in ShellKind]?: (
    command: Commands[Kind]['command'],
  ) => Promise<Commands[Kind]['result']> | Commands[Kind]['result'];
};

/** The command `command` done by `shell`, which may throw; refused where it has no such part. */
async function doneByShell<Kind extends ShellKind>(
  shell: Shell | undefined,
  command: CommandOf<Kind>,
): Promise<Answered<Kind>> {
  const handler = shell?.[command.kind];
  if (handler === undefined) {
    return refused(`This playground takes no '${command.kind}'.`);
  }
  return done(await handler(command));
}

/** What a build claims of a session: one build or one run at a time (builds.ts). */
interface BuildClaim {
  /** `work` done with the session claimed for a build, from now until it ends. */
  readonly asked: <Result>(work: () => Promise<Result>) => Promise<Result>;
}

/**
 * How a session answers what its `shell` alone can do. A build is refused while `isLive`, a run
 * living: nothing is built beside one, so one build is in use. Taken, it claims `builds` to its end.
 */
export const shellCommands = (
  shell: () => Shell | undefined,
  isLive: () => boolean,
  builds: BuildClaim,
) => ({
  build: (command: CommandOf<'build'>) =>
    isLive()
      ? refused('A run lives: stop it before building.')
      : builds.asked(() => doneByShell(shell(), command)),
  example: (command: CommandOf<'example'>) => doneByShell(shell(), command),
  source: (command: CommandOf<'source'>) => doneByShell(shell(), command),
});

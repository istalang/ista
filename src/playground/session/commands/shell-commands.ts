/**
 * The commands a session only passes on (docs/arch/playground.md): what its shell
 * alone can do (a build of the open texts, another example, a source file's text, the project's
 * files on a disk and a write of one). A session
 * whose shell has no such part refuses the command, saying so.
 */

import type { SourceAsked } from '../../build/source-asked.ts';
import type { Answered, CommandOf, Commands } from '../../protocol/page-commands.ts';
import { refused } from '../../protocol/page-commands.ts';
import { done } from './command-answers.ts';

type ShellKind = 'build' | 'example' | 'source' | 'files' | 'save';

/** What its shell alone can do for a session: each command it takes, answered or thrown. */
export type Shell = {
  readonly [Kind in ShellKind]?: (
    command: Asked[Kind],
  ) => Promise<Commands[Kind]['result']> | Commands[Kind]['result'];
};

/** What a shell is asked with: the page's command, a source's with the build meant. */
type Asked = { readonly [Kind in ShellKind]: Commands[Kind]['command'] } & {
  readonly source: SourceAsked;
};

/** The command `command` done by `shell`, which may throw; refused where it has no such part. */
async function doneByShell<Kind extends ShellKind>(
  shell: Shell | undefined,
  command: Asked[Kind] & { readonly kind: Kind },
): Promise<Answered<Kind>> {
  const handler = shell?.[command.kind];
  if (handler === undefined) {
    return refused(`This playground takes no '${command.kind}'.`);
  }
  return done(await handler(command));
}

/** What these commands read of a session's builds (builds.ts). */
interface BuildsAsked {
  /** The build whose reading a page is shown. */
  readonly shownOf: SourceAsked['of'];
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
  builds: BuildsAsked,
) => ({
  build: (command: CommandOf<'build'>) =>
    isLive()
      ? refused('A run lives: stop it before building.')
      : builds.asked(() => doneByShell(shell(), command)),
  example: (command: CommandOf<'example'>) => doneByShell(shell(), command),
  source: (command: CommandOf<'source'>) =>
    doneByShell(shell(), { ...command, of: builds.shownOf }),
  files: (command: CommandOf<'files'>) => doneByShell(shell(), command),
  save: (command: CommandOf<'save'>) => doneByShell(shell(), command),
});

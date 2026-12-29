/**
 * The commands a session only passes on (docs/work/playground/design.md §3): what its shell
 * alone can do (a build of the open texts, another example, a source file's text) and what reads
 * the statement record. A session with no such part refuses the command, saying so.
 */

import { thrownMessage } from '../../foundation/structures/thrown.ts';
import type { Answered, CommandOf, Commands } from '../protocol/page-commands.ts';
import { done, refused } from './command-answers.ts';

type ShellKind = 'build' | 'example' | 'source';
type RecordKind = 'steps' | 'variables';

/** What its shell alone can do for a session: each command it takes, answered or thrown. */
export type Shell = {
  readonly [Kind in ShellKind]?: (
    command: Commands[Kind]['command'],
  ) => Promise<Commands[Kind]['result']> | Commands[Kind]['result'];
};

/** What reads a run's statement record: the session's own, once it keeps one (session/record/). */
export type RecordReader = {
  readonly [Kind in RecordKind]: (
    command: Commands[Kind]['command'],
  ) => Commands[Kind]['result'] | undefined;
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

/** What `record` holds for `command`; refused where it holds nothing of the stream. */
export function readOfRecord<Kind extends RecordKind>(
  record: RecordReader | undefined,
  command: CommandOf<Kind>,
): Answered<Kind> {
  const read = record?.[command.kind](command);
  return read === undefined ? refused('No record of that stream is kept.') : done(read);
}

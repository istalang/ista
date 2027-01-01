/**
 * How a start asked of a session begins, or why it is refused (docs/arch/playground.md, The run):
 * decided in one place, before anything of the run changes, and again where the run or the build
 * it was decided on is another by the time its runner loaded (../session.ts).
 */

import type { InputChecks } from '../../build/input-check.ts';
import type { CommandOf } from '../../protocol/page-commands.ts';
import type { StartedBy } from '../../protocol/page-events.ts';
import type { BuildHeld } from '../builds.ts';

/** How a start begins, or why not. */
type StartKind =
  | { readonly refused: string }
  | {
      readonly refused?: undefined;
      /** Whether it runs in a context made for it; live code is a run of its own. */
      readonly inContext: boolean;
      readonly isMain: boolean;
      /** Whether it begins the run that lives anew, as `main` does. */
      readonly isAnew: boolean;
    };

/** What a start is asked beside. */
interface StartBeside {
  readonly by: StartedBy;
  /** Whether a run lives. */
  readonly isLive: boolean;
  /** Whether a build is being made. */
  readonly isMaking: boolean;
  readonly check: InputChecks['arguments'] | undefined;
}

/**
 * How the start `asked` of `build` begins: where its function runs (§17.3), as the interface
 * marks it.
 *
 * - One into a context has its arguments checked here, since the call's own end is nobody's
 *   answer: a person hears at once what was unfit.
 * - Only a person begins a run anew. A stand-in is itself made anew with the run, so one that
 *   starts `main` as it connects would begin the next for ever.
 */
export function startKind(
  build: BuildHeld | undefined,
  asked: CommandOf<'start'>,
  { by, isLive, isMaking, check }: StartBeside,
): StartKind {
  // As a build is refused beside a run: what would start is about to be another build's.
  if (isMaking) {
    return { refused: 'A build is being made: start once it is.' };
  }
  if (build === undefined) {
    return { refused: 'No build of the program runs yet.' };
  }
  const { function: function_ } = asked;
  const start = build.interface.starts.find(({ key }) => key === function_);
  if (start === undefined) {
    return { refused: `The program has no start keyed '${function_}'.` };
  }
  const isMain = function_ === build.main;
  const isAnew = isMain && isLive;
  if (isAnew && by !== 'person') {
    return { refused: 'A run lives, and only a person begins it anew.' };
  }
  const inContext = start.mark === 'ista';
  const unfit = inContext ? check?.(function_, asked.arguments) : undefined;
  return unfit === undefined
    ? { inContext, isMain, isAnew }
    : { refused: `Nothing was started. ${unfit}` };
}

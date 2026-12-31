/**
 * The functions of a program a person may start from the top bar (the canvas, Run menu): its own
 * alone (`ownStarts`). `main` is the button itself, so the list the arrow opens leaves it out;
 * the dialog still takes it, where it has inputs to ask for.
 *
 * The function asked for is the page's own state (`startAskedKey`), not the dialog's: the list and
 * the button ask for one, the dialog shows it, and neither holds the other.
 */

import type { InterfaceStart, ProgramInterface } from '@istalang/ista/interface';
import { type EventOf, ownStarts } from '@istalang/ista/playground';
import { typeWords } from '../../../kit/schema/type-words.ts';

type Taken = NonNullable<EventOf<'build'>['taken']>;

/** What the arrow says it does, and its list is called. */
export const START_A_FUNCTION = 'Start a function';

/** The page-state key of the function whose dialog is open: its key, or none. */
export const startAskedKey = 'start:asked';

/** What the arrow lists: every function a person may start but `main`. */
export const startsListed = ({ interface: described, main }: Taken): readonly InterfaceStart[] =>
  ownStarts(described).filter(({ key }) => key !== main);

/** The function `key` names among those a person may start, `main` too. */
export const startAsked = (
  { interface: described }: Taken,
  key: string | undefined,
): InterfaceStart | undefined => ownStarts(described).find((start) => start.key === key);

/** A start's inputs as it declares them: `(req: Leave, days: Int)`. */
export function signature(
  { parameters }: InterfaceStart,
  types: ProgramInterface['types']['read'],
): string {
  const each = parameters.map(({ name, schema }) => `${name}: ${typeWords({ schema, types })}`);
  return `(${each.join(', ')})`;
}

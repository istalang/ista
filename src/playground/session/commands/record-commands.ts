/**
 * The commands that only read what is kept of a run (docs/arch/playground.md, The record): its
 * steps, a stack at one of them, and every place there is to look at.
 */

import type { CommandOf } from '../../protocol/page-commands.ts';
import type { RunKept } from '../run/run-kept.ts';
import { done, heldOr } from './command-answers.ts';

const noStep = 'The record holds no such step.';

/** How a session answers what is read of the run `kept` gives, the one of now. */
export const recordCommands = (kept: () => RunKept) => ({
  steps: ({ stream, from, to }: CommandOf<'steps'>) =>
    heldOr(kept().record.steps(stream, from, to), noStep),
  variables: ({ stream, paths, ...at }: CommandOf<'variables'>) =>
    heldOr(kept().record.variables(stream, at, paths), noStep),
  places: (asked: CommandOf<'places'>) => done({ stretches: kept().places.all(asked) }),
});

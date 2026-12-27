/**
 * What the algebra reads of a program: declarations only through the seam (../type/type-rules.ts),
 * each function taking the part of it it reads; these are the members a question
 * (emptiness/emptiness.ts) reads.
 *
 * - The members are listed once, as values: two rules objects with the same ones answer every
 *   question alike, which is how a copy of a checker's rules (a fit's, an inference's) finds the
 *   answers kept for them, and one judging a member its own way doesn't (questions.ts).
 */

import type { TypeRules } from '../type/type-rules.ts';

/** The members of a program's rules a question reads. */
export const algebraMembers = [
  'meets',
  'varianceOf',
  'awaitedOf',
  'partsOf',
  'knownBoundsOf',
  'openBoundOf',
  'traitImplies',
] as const satisfies readonly (keyof TypeRules)[];

/** The rules of a program the algebra's questions and constructors read. */
export type AlgebraRules = Pick<TypeRules, (typeof algebraMembers)[number]>;

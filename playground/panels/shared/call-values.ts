/**
 * What a call passed, as Ista writes it (docs/work/playground/design.md §10): each value written
 * with the type the program's interface gives its place, so a struct has its name. A call of no
 * extern the build lists is written as its JSON alone says.
 */

import type { InterfaceExtern, ProgramInterface } from '@istalang/ista/interface';
import type { EventOf, Viewed } from '@istalang/ista/playground';
import { writtenValue } from '../../kit/kit.ts';
import { decoded } from '../../kit/words/values.ts';

/** The interface of the build that runs. */
export const describedOf = ({ build }: Pick<Viewed, 'build'>): ProgramInterface | undefined =>
  build?.taken?.interface;

/** What `call` passed, as its arguments are written: `(Leave{days: 3}, "omid")`. */
export function askedWords(call: EventOf<'call'>, described: ProgramInterface | undefined): string {
  const passed = decoded(call.arguments);
  if (!Array.isArray(passed)) {
    return `(${call.arguments})`;
  }
  const parameters = externOf(call, described)?.parameters ?? [];
  // The program wrote them: its types as written.
  const types = described?.types.write ?? {};
  const each = passed.map((value, at) =>
    writtenValue(value, { schema: parameters[at]?.schema ?? {}, types }),
  );
  return `(${each.join(', ')})`;
}

/** The extern `call` is a call of, in the build that runs. */
export function externOf(
  call: EventOf<'call'>,
  described: ProgramInterface | undefined,
): InterfaceExtern | undefined {
  return described?.externs.find(({ key }) => key === call.key);
}

/** How an open call nothing answers yet is said, in To answer and in Calls alike. */
export const NOBODY_YET = 'Nobody yet';

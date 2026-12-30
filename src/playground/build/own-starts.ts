/**
 * The functions of a program a person starts by hand (docs/arch/playground.md, The run): the
 * program's own, which a build's interface lists among every start of every package it holds
 * (definition/formats/interface.ts), since a host may start any.
 *
 * - **Its own package's:** declared in a module of the root package. A library's are its
 *   insides here, operators and helpers among them, whatever a host could do with them.
 * - **None private** (§13.1): a `_name` is its module's own, by its author's word.
 * - Told by what the interface says of each start, its module and its declared name, never by
 *   reading its key or its location.
 */

import type { InterfaceStart, ProgramInterface } from '../../definition/formats/interface.ts';
import { modulePlaceOf } from '../../foundation/language/names/import-paths.ts';
import { isPrivate } from '../../foundation/language/names/naming.ts';
import { rootCopy } from '../../foundation/language/names/package-paths.ts';

/** The starts of `described` that are the program's own, in the order it lists them. */
export function ownStarts(described: ProgramInterface): readonly InterfaceStart[] {
  return described.starts.filter(
    ({ module, name }) =>
      modulePlaceOf(module)?.copy === rootCopy && !name.split('.').some(isPrivate),
  );
}

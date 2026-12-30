/**
 * The functions of a program a person starts by hand (docs/arch/playground.md, The run): the
 * program's own, which a build's interface lists among every start of every package it holds
 * (definition/formats/interface.ts), since a host may start any.
 *
 * - **Its own package's:** declared in a module of the root package. A library's are its
 *   insides here, operators and helpers among them, whatever a host could do with them.
 * - **None private** (§13.1): a `_name` is its module's own, by its author's word.
 * - Told by where each start is declared (`location`), never by parsing its key's types.
 */

import type { InterfaceStart, ProgramInterface } from '../../definition/formats/interface.ts';
import { modulePlaceOf } from '../../foundation/language/names/import-paths.ts';
import { isPrivate } from '../../foundation/language/names/naming.ts';
import { rootCopy } from '../../foundation/language/names/package-paths.ts';

/** `<module>:<line>:<column>`, as an interface writes a location. */
const located = /^(?<module>.*):\d+:\d+$/u;

const parameters = /\(.*$/su;

/** The name a start's key spells after its module, up to its parameters: `Home.read`. */
const nameIn = (key: string, module: string) =>
  key.slice(module.length + 1).replace(parameters, '');

/** The starts of `described` that are the program's own, in the order it lists them. */
export function ownStarts(described: ProgramInterface): readonly InterfaceStart[] {
  return described.starts.filter(({ key, location }) => {
    const module = located.exec(location)?.groups?.module;
    return (
      module !== undefined &&
      modulePlaceOf(module)?.copy === rootCopy &&
      !nameIn(key, module).split('.').some(isPrivate)
    );
  });
}

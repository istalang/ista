/**
 * Which of its function's parameters a default reads (§6.1): the places, in the function's list as
 * written, of the parameters its value names. One answer for the two that ask:
 * - **typing** declares only them, each typed alone, to check a default that types its parameter,
 *   so a default never types a parameter it doesn't read, one whose own default may be typing now
 *   (parameters.ts);
 * - **the default's flow** takes only them (rules/flow/build/parameters.ts), so the flows of a
 *   struct's n defaults don't each take every field before theirs.
 *
 * - Found by the names the value writes, each looked up among the parameters' (`parameterPlacesByName`),
 *   never by a walk over the parameters before the default, which a struct's fields would make once
 *   for each of them. A name resolves only to a parameter before its default: the binder defines a
 *   parameter after its default.
 * - An entry of its own, equal while the places are: it reads the module's tree, which the defaults
 *   checked through it must not depend on whole, or an edit anywhere in the module would check
 *   and analyse them again.
 */

import { sameItems } from '../../../../../foundation/structures/equality.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import {
  type Parameter,
  parameterPlacesByName,
  writtenParametersOf,
} from '../../../../syntax/expressions/closures/parameters.ts';
import type { Expression } from '../../../../syntax/expressions/index.ts';
import { nodesUnder } from '../../../../syntax/tree/traversal.ts';
import type { CheckerContext } from '../../../contexts/context.ts';

/** The places `parameter`'s default reads among `declaration`'s parameters, in order. */
export type DefaultReads = (
  declaration: FunctionDeclaration,
  parameter: Parameter,
) => readonly number[];

type ReadsSeams = Pick<CheckerContext, 'entries' | 'moduleOf' | 'inputs' | 'bindings'>;

/** What each default of `checker`'s functions reads (the banner); none for a parameter with none. */
export function defaultReadsOf(checker: ReadsSeams): DefaultReads {
  const reads = checker.entries.table({
    name: 'parameters a default reads',
    compute: (parameter: Parameter, declaration: FunctionDeclaration) =>
      parameter.defaultValue === undefined
        ? []
        : placesNamed(checker, declaration, parameter.defaultValue),
    equal: sameItems<number>((first, second) => first === second),
  });
  return (declaration, parameter) => reads.get(parameter, declaration);
}

/** The places of the parameters of `declaration` that `value` names, in order. */
function placesNamed(
  checker: ReadsSeams,
  declaration: FunctionDeclaration,
  value: Expression,
): readonly number[] {
  const module = checker.moduleOf(declaration);
  const places = parameterPlacesByName(writtenParametersOf(declaration.parameters));
  const named = new Set(
    nodesUnder(checker.inputs.treeOf(module), value).flatMap((node) => {
      const entity =
        node.kind === 'Identifier' ? checker.bindings.entityOf(module, node) : undefined;
      const place = entity?.kind === 'variable' ? places.get(entity.name) : undefined;
      return place === undefined ? [] : [place];
    }),
  );
  return [...named].toSorted((first, second) => first - second);
}

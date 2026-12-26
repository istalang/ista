/**
 * The code a program runs, as the expansion graph reads it (functions.ts): a function's, and a
 * top-level constant's initializer, which calls and converts as a body does. Nothing calls a
 * constant, so it is no node; but the value it puts into an `any` carries a witness whichever call
 * through that `any` runs, and a witness its call chooses is one a function it calls may put in,
 * so a cycle may come back only through it.
 *
 * A value put into an `any` is the call choosing its witnesses (§8.3): a requirement called on the
 * `any` runs whichever was put in, wherever. Where the value's type is one only an instantiation
 * decides (a type parameter, a struct condition's field), the function leaves the conversion to
 * the calls instantiating it, closed over its generic callees as every such question is
 * (../noted-checks/closed-over-calls.ts); the call making the type known is where the value is
 * put in.
 */

import type { EntryTable } from '../../../../../foundation/structures/memo/entries/index.ts';
import {
  fieldsDeclarationOf,
  functionsOf,
  isFieldsFunction,
} from '../../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { Declaration } from '../../../../syntax/declarations/index.ts';
import type { TopConstant } from '../../../../syntax/items.ts';
import type { Invalid } from '../../../../syntax/tree/node.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { codeBodiesOf, constantCodeOf, isTopConstant } from '../../../rules/flow/function-code.ts';
import { writtenCallsIn } from '../../../rules/reach/index.ts';
import type { CheckedBody } from '../../../surface/body/checked-body.ts';
import { callsMadeWith, type ReachedCall } from '../../../surface/calls/call-walks.ts';
import type { RunCode } from '../../../surface/calls/expansion-run.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import {
  awaitsReading,
  type Conversion,
  conversionsPutBy,
  heldConversions,
  type SitedConversion,
  witnessesPutIn,
} from '../../../types/fitting/any-conversions.ts';
import { mentionsAnyOf } from '../../../types/parts/type-parts.ts';
import { type PutRequirement, putRequirements } from '../../../types/traits/met-requirements.ts';
import type { Type } from '../../../types/type/index.ts';
import { closedOverCalls, typeMappingOf } from '../noted-checks/closed-over-calls.ts';
import { namesReadUnder } from '../used-code/names-read.ts';
import { isGeneric } from './edges.ts';

/** The code a module of `items` runs: its functions, those its fields read as, and its constants. */
export function runCodeOf(items: readonly (Declaration | Invalid)[]): readonly RunCode[] {
  return [...functionsOf({ items }), ...items.filter(isTopConstant)];
}

/**
 * The conversions a read out of an `any` finds in a code (held-members.ts), as whoever judges the
 * code found them: a module's check among the code it runs, a run among the code run.
 */
export type FoundIn = (code: RunCode) => readonly SitedConversion[];

/** No conversion found: what a code's own text makes. */
export const noneFound: FoundIn = () => [];

/** What the code of one checker's program reaches, puts into an `any` and reads (the banner). */
export class RunCodeReads {
  readonly #checker: CheckerContext;
  readonly #conversionsRead: (call: FunctionCall) => readonly Conversion[];
  /** The conversions into an `any` each function leaves the calls instantiating it. */
  readonly #left: (declaration: FunctionDeclaration) => readonly Left[];
  readonly #conversions: EntryTable<CheckerNote, RunCode, readonly SitedConversion[]>;
  /** The witnesses each one's values carry into an `any`: read per edge, per report and per run. */
  readonly #puts: EntryTable<CheckerNote, RunCode, readonly PutRequirement[]>;

  /** `conversionsRead` gives what a call's reads of annotations put into an `any` (§5.5). */
  constructor(
    checker: CheckerContext,
    conversionsRead: (call: FunctionCall) => readonly Conversion[],
  ) {
    this.#checker = checker;
    this.#conversionsRead = conversionsRead;
    // Every conversion naming the function's own type parameters is left: only an instantiation
    // says which type is put in, and so which types an `any` holds (held-members.ts). So is a
    // read of only some of what a value holds: only one says whether it reads an `any` out.
    this.#left = closedOverCalls<Left>(checker, {
      name: 'expansion conversions left',
      own: (declaration, own) => [
        ...this.#written(declaration)
          .map(({ conversion }) => conversion)
          .filter(
            (conversion) =>
              witnessesPutIn(checker, conversion) === undefined ||
              mentionsAnyOf(conversion.to, own) ||
              mentionsAnyOf(conversion.member, own),
          )
          .map((conversion): Left => ({ kind: 'put', ...conversion })),
        ...this.bodies(declaration)
          .flatMap((body) => body.heldReads())
          .filter(awaitsReading)
          .map(({ from, member }): Left => ({ kind: 'read', from, member })),
      ],
      typesOf,
      mapped: (left, mapping) =>
        left.kind === 'put'
          ? { kind: 'put', to: mapping.any(left.to), member: mapping.type(left.member) }
          : { kind: 'read', from: mapping.type(left.from), member: mapping.type(left.member) },
      keyedBy: typesOf,
    });
    this.#conversions = checker.entries.table({
      name: 'expansion conversions',
      compute: (code) => this.#conversionsOf(code),
    });
    this.#puts = checker.entries.table({
      name: 'expansion puts',
      compute: (code) => putRequirements(checker, this.conversions(code)),
    });
  }

  /**
   * The calls `code` reaches (rules/reach/index.ts), a constant's those its initializer makes, and
   * those the witnesses it puts into an `any` make in turn, the conversions `found` in it among
   * them.
   */
  callsReached(code: RunCode, found: FoundIn): readonly ReachedCall[] {
    return [
      ...this.#reached(code),
      ...this.puts(code, found).flatMap(({ site, witness }) =>
        callsMadeWith(witness).map((call) => ({ site, call })),
      ),
    ];
  }

  /**
   * The witnesses the values `code` puts into an `any` carry in, each with the function it meets:
   * its conversions' (`conversions`), and those of the conversions `found` in it.
   */
  puts(code: RunCode, found: FoundIn): readonly PutRequirement[] {
    const here = found(code);
    const written = this.#puts.get(code);
    return here.length === 0 ? written : [...written, ...putRequirements(this.#checker, here)];
  }

  /**
   * The top-level constants `code`'s text names: lowering reads each as its value, so what its
   * initializer put into an `any` is in the code reading it, though nothing calls the constant.
   */
  constantsRead(code: RunCode): readonly TopConstant[] {
    const { bindings, inputs } = this.#checker;
    const module = this.#checker.moduleOf(code);
    const written =
      code.kind === 'FunctionDeclaration' && isFieldsFunction(code)
        ? fieldsDeclarationOf(code)
        : code;
    const { topLevel } = namesReadUnder(bindings, inputs.treeOf(module), module, written);
    return [...topLevel.keys()].flatMap((entity) =>
      entity.kind === 'variable' && isTopConstant(entity.owner) && entity.owner !== code
        ? [entity.owner]
        : [],
    );
  }

  /**
   * The values `code` puts into an `any` as written (§8.3): its own conversions', those a generic
   * callee left it, at the call making their types known, and each annotation a read by trait a
   * call decides takes (§5.5), at that call.
   */
  conversions(code: RunCode): readonly SitedConversion[] {
    return this.#conversions.get(code);
  }

  #conversionsOf(code: RunCode): readonly SitedConversion[] {
    const atCalls = this.#reached(code).flatMap(({ site, call }) => {
      if (call.kind !== 'function' || !isGeneric(call.function)) {
        return [];
      }
      const mapping = typeMappingOf(this.#checker, call);
      const left = this.#left(call.function).flatMap((each): readonly Conversion[] =>
        each.kind === 'put'
          ? [{ to: mapping.any(each.to), member: mapping.type(each.member) }]
          : heldConversions(this.#checker, mapping.type(each.from), mapping.type(each.member)),
      );
      return [...left, ...this.#conversionsRead(call)].map(
        (conversion): SitedConversion => ({ site, conversion }),
      );
    });
    return [...this.#written(code), ...atCalls];
  }

  #reached(code: RunCode): readonly ReachedCall[] {
    return code.kind === 'FunctionDeclaration'
      ? this.#checker.reachedCalls(code)
      : writtenCallsIn(this.#checker, this.bodies(code));
  }

  #written(code: RunCode): readonly SitedConversion[] {
    return this.bodies(code).flatMap((body) => conversionsPutBy(this.#checker, body));
  }

  bodies(code: RunCode): readonly CheckedBody[] {
    if (code.kind === 'FunctionDeclaration') {
      return codeBodiesOf(this.#checker, code);
    }
    const body = constantCodeOf(this.#checker, code);
    return body === undefined ? [] : [body];
  }
}

/**
 * What a function leaves the calls instantiating it: a value put into an `any`, or a read of only
 * some of what a value holds, which puts into an `any` what it reads out of another once both of
 * its types are known (types/fitting/any-conversions.ts `heldConversions`).
 */
type Left =
  | ({ readonly kind: 'put' } & Conversion)
  | { readonly kind: 'read'; readonly from: Type; readonly member: Type };

/** The types what is left is kept by, and told apart by. */
function typesOf(left: Left): readonly Type[] {
  // A read's holder first, a put's `any` last: the two of one pair of types are told apart.
  return left.kind === 'put' ? [left.member, left.to] : [left.from, left.member];
}

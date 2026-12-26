/**
 * The `exactly` relation with variables (§4.6): whether a subject is the type a pattern writes, each
 * variable binding the part standing where it is written (`within` is ./inclusion.ts's).
 *
 * - Identity is by form: the pattern's and the subject's are one, part by part, after aliases
 *   resolve, with no conversion into a union and no one-element tuple: `Box<"a">` is no
 *   `Box<String>`. Two known types are one normal form (`sameNormalForm`); only a part holding a
 *   variable or a type not known yet is related by its parts.
 * - A union pattern's member holding variables takes a member of the subject, so it must be left
 *   one; one variable standing whole (`infer T | None`) binds what is left, which must be
 *   something. Members that pair several ways, or two variables standing whole, can't split what
 *   is left: undecided while the subject isn't known, failing once it is.
 * - A known subject never leaves the relation undecided. One not known yet (a type parameter, or a
 *   type computed from one) decides nothing: whatever it becomes might match, unless the pattern is
 *   that very type or a variable taking it whole. So does a union holding one as a member, on
 *   either side: its members are settled only then, the written ones too, since the one not known
 *   may be one of them, hold one, or absorb one (`T | None` at `T = None` leaves an `infer`
 *   nothing). That over-waits where a member could never be taken (`T | Int` against
 *   `Array<infer R> | None`), which is safe. A part known to differ elsewhere fails it whatever
 *   the rest becomes, which is what lets a generic body skip a case (§8.1).
 *
 * The matching itself is types/fitting/fit/exact.ts's, which equality while inferring shares.
 */

import { exactly } from '../../types/fitting/fit/exact.ts';
import { sameNormalForm } from '../../types/identity/identity.ts';
import { awaitsInstantiation, isKnown } from '../../types/parts/knowing.ts';
import { unaliased } from '../../types/parts/spellings.ts';
import { type Answer, answerFor, noAnswer, pendingAnswer } from '../../types/type/answers.ts';
import { membersOf, type Type } from '../../types/type/index.ts';
import { bindToError, bindVariable, type Matching, probed, variableOf } from './matching.ts';

/** Whether `subject` is exactly `pattern`, each variable binding its part (the banner). */
export function relatesExactly(matching: Matching, pattern: Type, subject: Type): Answer {
  const { typeRules } = matching.asking.checker;
  const undecided = (type: Type) => (isKnown(type) ? noAnswer : pendingAnswer);
  const found = (member: Type) => variableOf(matching, member) !== undefined;
  // A union holding a type not known yet as a member is not known either (the banner).
  const awaited = (type: Type) =>
    membersOf(type).some((member) => awaitsInstantiation(member) && !found(member));
  return exactly(unaliased(pattern), unaliased(subject), {
    rules: typeRules,
    unfolding: matching.unfolding,
    isVariable: (key) => matching.variables.has(key),
    bind: (variable, type) => bindVariable(matching, variable, type),
    meetError: (met) => bindToError(matching, { patterns: [met] }),
    same: (written, type) =>
      isKnown(written) && isKnown(type) ? answerFor(sameNormalForm(written, type)) : undefined,
    waits: (written, type) => {
      if (!(awaited(written) || awaited(type))) {
        return;
      }
      return sameNormalForm(written, type) ? answerFor(true) : pendingAnswer;
    },
    probed: (probe) => probed(matching, probe),
    nothingLeft: noAnswer,
    severalWays: undecided,
  });
}

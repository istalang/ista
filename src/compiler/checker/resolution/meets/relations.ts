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
 *   that very type or a variable taking it whole. So does a union holding one against a union
 *   pattern: it may become one of the pattern's members, leaving an `infer` less than it seems
 *   (`T | None` at `T = None`). A part known to differ fails it whatever the rest becomes, a known
 *   member of such a union among them (`unionAwaited`), which is what lets a generic body skip a
 *   case (§8.1).
 *
 * The matching itself is types/fitting/fit/exact.ts's, which equality while inferring shares.
 */

import { exactly, sameHead } from '../../types/fitting/fit/exact.ts';
import { pairsByHead } from '../../types/fitting/fit/paired-parts.ts';
import { sameNormalForm } from '../../types/identity/identity.ts';
import { awaitsInstantiation, isKnown } from '../../types/parts/knowing.ts';
import { unaliased } from '../../types/parts/spellings.ts';
import { type Answer, answerFor, noAnswer, pendingAnswer } from '../../types/type/answers.ts';
import { membersOf, type Type, type UnionType } from '../../types/type/index.ts';
import { bindToError, bindVariable, type Matching, probed } from './matching.ts';

/** Whether `subject` is exactly `pattern`, each variable binding its part (the banner). */
export function relatesExactly(matching: Matching, pattern: Type, subject: Type): Answer {
  const { typeRules } = matching.asking.checker;
  const undecided = (type: Type) => (isKnown(type) ? noAnswer : pendingAnswer);
  return exactly(unaliased(pattern), unaliased(subject), {
    rules: typeRules,
    unfolding: matching.unfolding,
    isVariable: (key) => matching.variables.has(key),
    bind: (variable, type) => bindVariable(matching, variable, type),
    meetError: (met) => bindToError(matching, { patterns: [met] }),
    same: (written, type) =>
      isKnown(written) && isKnown(type) ? answerFor(sameNormalForm(written, type)) : undefined,
    waits: (written, type) => {
      if (written.kind === 'union' && membersOf(type).some(awaitsInstantiation)) {
        return sameNormalForm(written, type) ? answerFor(true) : unionAwaited(written, type);
      }
      if (!(awaitsInstantiation(type) || awaitsInstantiation(written))) {
        return;
      }
      return sameNormalForm(written, type) ? answerFor(true) : pendingAnswer;
    },
    probed: (probe) => probed(matching, probe),
    nothingLeft: noAnswer,
    severalWays: undecided,
  });
}

/**
 * What a union `subject` holding a member not known yet answers a union `pattern`: that member may
 * become any of the pattern's, or a union holding one, so nothing is decided, unless a known member
 * of the subject is one no member of the pattern may take, which fails it whatever the rest becomes.
 */
function unionAwaited(pattern: UnionType, subject: Type): Answer {
  const taken = (member: Type) =>
    pattern.members.some((each) => {
      if (isKnown(each)) {
        return sameNormalForm(each, member);
      }
      // One built of others takes a member of its head; a variable, or a type not known yet, any.
      return !pairsByHead(each) || (pairsByHead(member) && sameHead(each, member));
    });
  return membersOf(subject).every((member) => awaitsInstantiation(member) || taken(member))
    ? pendingAnswer
    : noAnswer;
}

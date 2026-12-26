/**
 * Whether a question about types holds (proposal 21, Rule 2): yes, no, or not yet, while it depends
 * on a type not known yet (`pending`) or reads more than a question may (`budget`), so a caller can
 * word its message ("write the type", "the question is too large").
 *
 * - The seam answers with it (type-rules.ts), so it sits beside the representation.
 * - The four answers are interned: the algebra's questions return one of these constants, never a
 *   fresh literal, which its entries tables replay by identity. A caller may hand one on with more
 *   beside it (a shortfall, what it bound), a copy that is no constant: an answer is asked through
 *   the readers here, never compared with a constant.
 * - Answers combine as Kleene's three-valued logic: a "no" decides a conjunction and a "yes" a
 *   disjunction whatever else is not yet known. Where two "not yet"s meet, `budget` wins, so a
 *   question that ran out says so rather than asking for a type already written.
 */

/**
 * What an answer says. The key is this module's alone, so no other reads an answer but through the
 * readers here: one deciding now collapses it by `mustHold` or `mayHold`, stating how it reads a
 * question past its budget; one keeping the question open asks `isYes`, `isNo` or `isNotYet` and
 * hands the answer on.
 */
const says: unique symbol = Symbol('says');

/** A question decided to hold. */
export interface YesAnswer {
  readonly [says]: 'yes';
}

/** A question decided not to hold. */
export interface NoAnswer {
  readonly [says]: 'no';
}

/** A question not decided yet, and why. */
export interface NotYet {
  readonly [says]: 'pending' | 'budget';
}

/** Whether a question about types holds: "not yet" while it depends on a type not known yet. */
export type Answer = YesAnswer | NoAnswer | NotYet;

export const yesAnswer: YesAnswer = Object.freeze({ [says]: 'yes' as const });
export const noAnswer: NoAnswer = Object.freeze({ [says]: 'no' as const });
export const pendingAnswer: NotYet = Object.freeze({ [says]: 'pending' as const });
export const budgetAnswer: NotYet = Object.freeze({ [says]: 'budget' as const });

/** Whether `answer` is a yes, for a site that hands on what is not (`mustHold` decides now). */
export function isYes<Found extends Answer>(answer: Found): answer is Extract<Found, YesAnswer> {
  return answer[says] === 'yes';
}

/** Whether `answer` is a no, for a site that hands on what is not (`mayHold` decides now). */
export function isNo<Found extends Answer>(answer: Found): answer is Extract<Found, NoAnswer> {
  return answer[says] === 'no';
}

/** Whether `answer` is not decided yet, whatever keeps it open. */
export function isNotYet<Found extends Answer>(answer: Found): answer is Extract<Found, NotYet> {
  return answer[says] !== 'yes' && answer[says] !== 'no';
}

/**
 * What a question past its budget reads as at a site deciding now: failing, while deciding, so a
 * choice errs toward the ordinary report; holding only where a failed choice is asked again, so one
 * it alone failed is reported as too large (`budgetReadingOf`). Each site states its reading.
 */
export type BudgetReading = 'holds' | 'fails';

/** Whether `answer` surely holds now: a yes; past its budget, as `budget` reads; never pending. */
export function mustHold(answer: Answer, budget: BudgetReading): boolean {
  switch (answer[says]) {
    case 'yes':
      return true;
    case 'no':
    case 'pending':
      return false;
    default:
      return budget === 'holds';
  }
}

/**
 * Whether `answer` may still hold: not a no; a pending one, whose settling decides it again; past
 * its budget, as `budget` reads.
 */
export function mayHold(answer: Answer, budget: BudgetReading): boolean {
  switch (answer[says]) {
    case 'yes':
    case 'pending':
      return true;
    case 'no':
      return false;
    default:
      return budget === 'holds';
  }
}

/** Whether `answer` waits on a type not known yet, which settling decides again (`pending`). */
export function isPending(answer: Answer): boolean {
  return answer[says] === 'pending';
}

/** Whether `answer` read more than a question may (`budget`), which a caller reports as too large. */
export function isPastBudget(answer: Answer): boolean {
  return answer[says] === 'budget';
}

/** How a caller decides a question past its budget where a choice is made now (`TypeRules`). */
interface BudgetPolicy {
  readonly budgetHolds?: boolean | undefined;
}

/** The budget reading of `rules`: holding only where they ask a failed choice again. */
export function budgetReadingOf(rules: BudgetPolicy): BudgetReading {
  return rules.budgetHolds === true ? 'holds' : 'fails';
}

/** The answer a decided question gets. */
export function answerFor(holds: boolean): Answer {
  return holds ? yesAnswer : noAnswer;
}

/** The answer of the opposite question: a "not yet" stays one. */
export function negatedAnswer(answer: Answer): Answer {
  switch (answer[says]) {
    case 'yes':
      return noAnswer;
    case 'no':
      return yesAnswer;
    default:
      return answer;
  }
}

/**
 * Whether every item's answer holds, asking no further once one doesn't: that item's own no, else
 * the most telling not yet, else yes.
 */
export function everyAnswer<Item, Found extends Answer = Answer>(
  items: Iterable<Item>,
  answerOf: (item: Item) => Found,
): Found | YesAnswer {
  let open: (Found & NotYet) | undefined;
  for (const item of items) {
    const answer = answerOf(item);
    if (isNo(answer)) {
      return answer;
    }
    if (isNotYet(answer)) {
      open = moreTelling(open, answer);
    }
  }
  return open ?? yesAnswer;
}

/** Whether some item's answer holds, asking no further once one does. */
export function someAnswer<Item>(items: Iterable<Item>, answerOf: (item: Item) => Answer): Answer {
  return firstHolding(items, answerOf).answer;
}

/**
 * Whether some item's answer holds, as `someAnswer`, with the first item whose answer does, asking
 * no further once one does.
 */
export function firstHolding<Item>(
  items: Iterable<Item>,
  answerOf: (item: Item) => Answer,
): { readonly answer: Answer; readonly holding?: Item } {
  let open: NotYet | undefined;
  for (const item of items) {
    const answer = answerOf(item);
    if (isYes(answer)) {
      return { answer: yesAnswer, holding: item };
    }
    if (isNotYet(answer)) {
      open = moreTelling(open, answer);
    }
  }
  return { answer: open ?? noAnswer };
}

/** Whether every question `asks` asks holds, asking none after one that doesn't. */
export function everyAsked<Found extends Answer>(
  asks: readonly (() => Found)[],
): Found | YesAnswer {
  return everyAnswer(asks, (ask) => ask());
}

/** Whether some question `asks` asks holds, asking none after one that does. */
export function someAsked(asks: readonly (() => Answer)[]): Answer {
  return someAnswer(asks, (ask) => ask());
}

/**
 * Of two "not yet"s, the one a message should give: the first, unless only the second ran out of
 * budget.
 */
function moreTelling<Open extends NotYet>(first: Open | undefined, second: Open): Open {
  return first === undefined || (second[says] === 'budget' && first[says] !== 'budget')
    ? second
    : first;
}

/**
 * What a lowering of code not checked whole beforehand reads of the checker and names entries by,
 * checking as it goes: a constant's call, lowered while its program is checked, over code holding no
 * mistake (`cleanCodeOnly`), and a build, over the code it uses (`usedCodeOnly`). Lowering reads no
 * mistaken body, so its own rules hold for what it does read; `LoweredMistake` stops it at one.
 */

import { withPushed } from '../../foundation/structures/collections/stack.ts';
import type { CheckedConstant, Checker } from '../checker/check.ts';
import type {
  CheckedClean,
  CleanQuestions,
} from '../checker/surface/declared/constants/constant-evaluator.ts';
import type { KeyedDeclaration } from '../checker/surface/durable-keys.ts';
import type { UsedCode } from '../checker/surface/used-code.ts';
import type { VariableDeclaration } from '../syntax/statements/index.ts';
import { type DeclaredTypes, declaredTypesOf, LoweredMistake } from './declared-types.ts';
import { type EntryKeys, entryKeysOf } from './tables/instances/entry-keys.ts';
import { type BodyOwner, ownerModule, ownerNode } from './tables/instances/index.ts';
import type { CleanQuestion, TableRequests } from './tables/requests.ts';

/** The readers and keys a lowering checking as it goes uses in place of the tables' own. */
interface CheckedReading {
  readonly declared: DeclaredTypes;
  readonly keys: EntryKeys;
}

/** What a lowering checking as it goes asks before it names a declaration or reads code. */
interface Asks {
  /** Whether `declaration` may be named by its key. */
  readonly named: (declaration: KeyedDeclaration) => boolean;
  /** Whether the body `owner` owns may be read. */
  readonly read: (owner: BodyOwner) => boolean;
  /** Told each constant read for its value. */
  readonly constant?: (declaration: VariableDeclaration) => void;
  /** Whether a constant read as written needs its value too. */
  readonly writtenValued: boolean;
}

/**
 * What a lowering reads of `checker` and names entries by, giving a declaration's key and a body
 * only once `asks` allows it, and a constant only with its value, else stopping lowering there
 * (`LoweredMistake`), before any of the body reading it is written: a constant with none failed,
 * its own call's failure reported.
 *
 * A key is asked for first, before any body: a call's argument may hold a lambda of a constant
 * declared twice (4005), whose two declarations no key tells apart.
 */
function checkedReading(checker: Checker, asks: Asks): CheckedReading {
  const declared = declaredTypesOf(checker);
  const keys = entryKeysOf(checker);
  return {
    declared: {
      ...declared,
      bodyOf: (owner) => {
        if (!asks.read(owner)) {
          throw new LoweredMistake('A body lowered holds a mistake checking reported.');
        }
        return declared.bodyOf(owner);
      },
      constantOf: (declaration) => {
        asks.constant?.(declaration);
        return valued(declared.constantOf(declaration));
      },
      constantNamed: (module, name) => valued(declared.constantNamed(module, name)),
      ...(asks.writtenValued
        ? { writtenConstantOf: (declaration) => valued(declared.writtenConstantOf(declaration)) }
        : {}),
    },
    keys: {
      ...keys,
      declaration: (declaration) => {
        if (!asks.named(declaration)) {
          throw new LoweredMistake('A declaration named holds a mistake.');
        }
        return keys.declaration(declaration);
      },
    },
  };
}

/** The reading of a constant's call, over code `checkedClean` says holds no mistake. */
export function cleanCodeOnly(checker: Checker, checkedClean: CleanQuestions): CheckedReading {
  return checkedReading(checker, {
    named: (declaration) => checkedClean.named(checker.moduleOf(declaration), declaration),
    read: (owner) => checkedClean.read(ownerModule(checker, owner), ownerNode(owner)),
    writtenValued: true,
  });
}

/** The clean check as one lowering asks it, each question recorded as the asking entry's. */
export interface RecordedClean extends CleanQuestions {
  /**
   * `question`, put again by a program taking over the entry whose lowering asked it
   * (tables/kept/kept-reuse.ts): answered clean already where it was since this lowering last
   * read a body.
   */
  readonly again: (question: CleanQuestion) => boolean;
  /**
   * Whether the constant's own check holds so far (`CheckedClean.ownSoFar`), asked outside every
   * shared result, before one is lowered: true inside one, whose asker asked.
   */
  readonly before: () => boolean;
  /**
   * What `lower` gives, the questions it asks answered as those of a result constants share
   * (`CheckedClean.shared`): an entry lowered inside one (tables/kept/lowering-reads.ts).
   */
  readonly sharing: <Lowered>(lower: () => Lowered) => Lowered;
  /**
   * Puts to the constant's own check each question asked while sharing, once outside every shared
   * result: whether all are clean. The constant's notes and reads are then its own entry's. Only
   * what the shared result reached waits for this; what the constant itself instantiates was
   * judged `before`.
   */
  readonly settled: () => boolean;
}

/**
 * `checkedClean`, each question put to it recorded in `requests` as the asking entry's. A question
 * is answered by entries of the checker (constants/checked-clean.ts), so one put again by each
 * program taking an entry over costs a read.
 */
export function recordedIn(requests: TableRequests, checkedClean: CheckedClean): RecordedClean {
  /** The checks of the shared results being lowered, the innermost last. */
  const shared: CleanQuestions[] = [];
  /** The questions asked while sharing, not yet put to the constant's own check. */
  const unsettled: CleanQuestion[] = [];
  const own = ({ asked, module, node }: CleanQuestion) => checkedClean[asked](module, node);
  const put = (question: CleanQuestion): boolean => {
    requests.ask(question);
    const within = shared.at(-1);
    if (within === undefined) {
      return own(question);
    }
    unsettled.push(question);
    return within[question.asked](question.module, question.node);
  };
  return {
    named: (module, node) => put({ asked: 'named', module, node }),
    read: (module, node) => put({ asked: 'read', module, node }),
    again: put,
    before: () => shared.length > 0 || checkedClean.ownSoFar(),
    sharing: (lower) => withPushed(shared, checkedClean.shared(), lower),
    settled: () => shared.length > 0 || unsettled.splice(0).every(own),
  };
}

/** `constant`, with its value; one with none failed, which stops the lowering reading it. */
function valued(constant: CheckedConstant | undefined): CheckedConstant | undefined {
  if (constant !== undefined && constant.form === undefined) {
    throw new LoweredMistake('A constant lowered code reads has no value.');
  }
  return constant;
}

/**
 * The reading of a build, using in `used` each declaration it names and each constant it reads,
 * before a body is read: a body holding a mistake stops the entry reading it. Constants a whole
 * build only looks for starts in are read as written, so looking uses none.
 */
export function usedCodeOnly(checker: Checker, used: UsedCode): CheckedReading {
  return checkedReading(checker, {
    named: (declaration) => {
      used.use(declaration);
      return true;
    },
    read: (owner) => {
      const node = ownerNode(owner);
      // A value's own node is no code a build uses: an annotation's, a computed alias's.
      if (node.kind === 'Annotation' || node.kind === 'TypeAliasDeclaration') {
        return true;
      }
      used.use(node);
      return !used.isMistaken(node);
    },
    constant: used.use,
    writtenValued: false,
  });
}

/**
 * What `lower` gives; none where a mistake in code `used` holds stops it, whatever invariant of
 * checked code it broke first.
 */
export function unlessMistaken<Lowered>(used: UsedCode, lower: () => Lowered): Lowered | undefined {
  try {
    return lower();
  } catch (error) {
    if (used.holdsMistake()) {
      return undefined;
    }
    throw error;
  }
}

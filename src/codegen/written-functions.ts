/**
 * A program's functions written from what earlier programs wrote of the same entries
 * (definition/run/written-functions.ts): the text of a kept entry's function is written once,
 * each number it names in its program's tables left open, and filled in for each program.
 *
 * - **Written marked, then cut:** the entry is emitted as any is, every table number spelled
 *   between two control characters no code holds (a string's are escaped, literal.ts), which the
 *   lines are then cut at. Rejected: numbers no program would use, found again in the text, which
 *   a literal of the same digits would pass for.
 * - **A number nothing names** leaves the function unkept, written for each program: what
 *   is filled in is read off the entry alone, by its keys and its own constants.
 */

import { referencesIn } from '../definition/references.ts';
import type {
  WrittenFunction,
  WrittenPart,
  WrittenReference,
  WrittenSlots,
} from '../definition/run/written-functions.ts';
import { type CodeFunction, codeFunction } from '../definition/tables/functions.ts';
import type { Definition } from '../definition/tables/index.ts';
import { memo } from '../foundation/structures/memo/index.ts';
import { unreachable } from '../foundation/structures/unreachable.ts';
import type { EmittedEntry } from './entry.ts';
import type { TableSpelling } from './instructions/entry-scope.ts';

/** How one code entry of a program is emitted, its table numbers spelled as told. */
type EmitEntry = (index: number, spell: TableSpelling) => EmittedEntry | undefined;

/** What opens and closes a marked number (the banner). */
const [opening, closing] = ['\u0001', '\u0002'];

/** A marked number: the table it is of, by its mark's letter, then the number. */
const marked = new RegExp(`${opening}([ftkd])(\\d+)${closing}`, 'gu');

const marks: TableSpelling = {
  function: (index) => `${opening}f${String(index)}${closing}`,
  type: (index) => `${opening}t${String(index)}${closing}`,
  constant: (index) => `${opening}k${String(index)}${closing}`,
  dictionary: (index) => `${opening}d${String(index)}${closing}`,
};

/** The constants `entry` refers to, each once, in the order its schema is walked. */
function constantsOf(entry: CodeFunction): readonly number[] {
  return [...new Set(referencesIn(codeFunction, entry, ['constant']).map(({ id }) => id))];
}

/** A program's numbers, by what a written function names them by. */
class ProgramNumbers {
  readonly #definition: Definition;
  readonly #functions: ReadonlyMap<bigint, number>;
  readonly #types: ReadonlyMap<bigint, number>;
  readonly #dictionaries: ReadonlyMap<bigint, number>;
  readonly #constants = new Map<number, readonly number[]>();

  constructor(definition: Definition) {
    this.#definition = definition;
    this.#functions = new Map(definition.functionKeys.map((key, index) => [key, index]));
    this.#types = new Map(definition.typeKeys.map((key, index) => [key, index]));
    this.#dictionaries = new Map(definition.dictionaryKeys.map((key, index) => [key, index]));
  }

  /** What names the number a function of entry `index` wrote marked `letter`; none it can't name. */
  referenceOf(index: number, letter: string, number: number): WrittenReference | undefined {
    const { functionKeys, typeKeys, dictionaryKeys } = this.#definition;
    if (letter === 'f' && number === index) {
      return { kind: 'self' };
    }
    const keyed = {
      f: ['function', functionKeys],
      t: ['type', typeKeys],
      d: ['dictionary', dictionaryKeys],
    } as const;
    if (letter === 'f' || letter === 't' || letter === 'd') {
      const [kind, keys] = keyed[letter];
      const key = keys[number];
      return key === undefined ? undefined : { kind, key };
    }
    const at = this.#constantsOf(index).indexOf(number);
    return at < 0 ? undefined : { kind: 'constant', at };
  }

  /** The numbers `references` name here, for the function of entry `index`. */
  numbersOf(index: number): (reference: WrittenReference) => number {
    return (reference) => {
      switch (reference.kind) {
        case 'self':
          return index;
        case 'function':
          return (
            this.#functions.get(reference.key) ?? unreachable('A function it names is missing.')
          );
        case 'type':
          return this.#types.get(reference.key) ?? unreachable('A type it names is missing.');
        case 'dictionary':
          return (
            this.#dictionaries.get(reference.key) ??
            unreachable('A dictionary it names is missing.')
          );
        case 'constant':
          return (
            this.#constantsOf(index)[reference.at] ?? unreachable('A constant it names is missing.')
          );
        default:
          return reference satisfies never;
      }
    };
  }

  /** The constants entry `index` refers to (`constantsOf`), listed once for all that ask. */
  #constantsOf(index: number): readonly number[] {
    return memo(this.#constants, index, () => constantsOf(this.#entry(index)));
  }

  #entry(index: number): CodeFunction {
    const entry = this.#definition.functions[index];
    return entry?.kind === 'code' ? entry : unreachable(`Entry ${String(index)} holds no code.`);
  }
}

/** `text`, a line written marked, in parts; none where it marks a number `referenceOf` can't name. */
function partsOf(
  text: string,
  referenceOf: (letter: string, number: number) => WrittenReference | undefined,
): readonly WrittenPart[] | undefined {
  const parts: WrittenPart[] = [];
  let from = 0;
  for (const match of text.matchAll(marked)) {
    const reference = referenceOf(match[1] ?? '', Number(match[2]));
    if (reference === undefined) {
      return undefined;
    }
    parts.push(text.slice(from, match.index), reference);
    from = match.index + match[0].length;
  }
  parts.push(text.slice(from));
  return parts;
}

/**
 * How the functions of `definition`'s entries with a slot among `slots` are emitted: each from
 * what its slot holds, written by `emit` and kept there the first time; none for an entry with no
 * slot, or whose function names what its entry doesn't hold.
 */
export function writtenOnce(
  definition: Definition,
  slots: WrittenSlots,
  emit: EmitEntry,
): (index: number) => EmittedEntry | undefined {
  const numbers = new ProgramNumbers(definition);
  const written = (index: number): WrittenFunction | undefined => {
    const emitted = emit(index, marks);
    if (emitted === undefined) {
      return undefined;
    }
    const lines: (readonly WrittenPart[])[] = [];
    for (const text of emitted.lines) {
      const parts = partsOf(text, (letter, number) => numbers.referenceOf(index, letter, number));
      if (parts === undefined) {
        return undefined;
      }
      lines.push(parts);
    }
    return { lines, instructions: emitted.instructions };
  };
  return (index) => {
    const key = definition.functionKeys[index];
    const slot = key === undefined ? undefined : slots.get(key);
    if (slot === undefined) {
      return;
    }
    slot.written ??= written(index);
    const kept = slot.written;
    if (kept === undefined) {
      return;
    }
    const numberOf = numbers.numbersOf(index);
    return {
      lines: kept.lines.map((parts) =>
        parts.map((part) => (typeof part === 'string' ? part : String(numberOf(part)))).join(''),
      ),
      instructions: kept.instructions,
    };
  };
}

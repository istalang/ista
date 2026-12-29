import type { Dictionary } from '../../definition/tables/dictionaries.ts';
import type { CodeFunction, FunctionDefinition } from '../../definition/tables/functions.ts';
import type { RunType } from '../../definition/tables/types.ts';
import type { Value } from '../../definition/values/values.ts';
import type { EntryHolders } from './holders.ts';

/**
 * How code spells the number of what it names in its program's tables: as it is, or, for a function
 * kept free of its program's numbering (../written-functions.ts), marked to be filled in.
 */
export interface TableSpelling {
  readonly function: (index: number) => string;
  readonly type: (index: number) => string;
  readonly constant: (index: number) => string;
  readonly dictionary: (index: number) => string;
}

/** Each number as it is. */
export const byNumber: TableSpelling = {
  function: String,
  type: String,
  constant: String,
  dictionary: String,
};

/** What an entry tells of itself: its frame alone, or its statements and what they wrote too. */
export type Records = 'frame' | 'statements';

/** What emitting one entry's instructions reads. */
export interface EntryScope extends EntryHolders {
  readonly index: number;
  readonly spell: TableSpelling;
  readonly entry: CodeFunction;
  readonly types: readonly RunType[];
  readonly functions: readonly FunctionDefinition[];
  readonly constants: readonly Value[];
  readonly dictionaries: readonly Dictionary[];
  /** Whether the entry runs on its frame record, saving its registers where it parks. */
  readonly onFrames: boolean;
  /** What the entry tells of itself, in a program that records (recording.ts); else nothing. */
  readonly records?: Records | undefined;
}

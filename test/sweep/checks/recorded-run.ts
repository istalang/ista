/**
 * A recording build (docs/arch/definition.md, "Recording") is the same program told as it runs:
 * every program of the corpus, lowered again to record and run with every stream listened to,
 * shows what its build does, and tells a record a reader can fold.
 *
 * - **The Definition** passes the verifier, and each variable of an entry told by statement lives
 *   in a register of its own, which no other variable's name reads.
 * - **The run** shows the output, panic and host calls its build's does: a hook telling the record
 *   changes nothing the program does.
 * - **Each stream** reads in order with nothing missing: a frame is told once, before anything is
 *   told of it, by a caller told before it; nothing is told of a frame once it returned or was
 *   unwound; a statement and a variable are those of an entry told by statement, at a `statement`
 *   instruction and among its variables; a library frame tells no statement and no variable.
 *
 * What it holds of a program is the events its run told.
 */

import { expect } from 'vitest';
import { lowerStarts } from '../../../src/compiler/lowering/lower.ts';
import { optimize } from '../../../src/compiler/optimizer/index.ts';
import { isToldByStatement } from '../../../src/definition/tables/functions.ts';
import type { Definition } from '../../../src/definition/tables/index.ts';
import { validationIssues } from '../../../src/definition/validation/index.ts';
import { memo } from '../../../src/foundation/structures/memo/index.ts';
import type { RecordEvent } from '../../../src/runtime/run/compiled/recording/events.ts';
import type { ProgramSubject } from '../../golden/subjects.ts';
import {
  type Check,
  observedOf,
  observedWith,
  oncePerDefinition,
  type Relowering,
  reloweredOf,
} from '../swept.ts';

/** A program as a recording build compiles it (src/compiler/compile.ts). */
const recordingLowering: Relowering = (checker, main) =>
  optimize(lowerStarts(checker, main, { recording: true }).definition);

/** What the verifier and the variables' registers show wrong in a recording build's `definition`. */
const definitionIssues = oncePerDefinition((definition) => {
  expect(validationIssues(definition)).toEqual([]);
  const sharing = definition.functions.flatMap((entry) => {
    const registers = isToldByStatement(entry)
      ? (entry.variables ?? []).map((each) => each.register)
      : [];
    return new Set(registers).size === registers.length ? [] : [entry.name];
  });
  expect(sharing, 'entries with two variables in one register').toEqual([]);
  return 1;
});

type Told<Kind extends RecordEvent['kind']> = Extract<RecordEvent, { readonly kind: Kind }>;

/** One stream of `definition`'s run as a reader folds it: the frames told so far, and what it can't place. */
class Reading {
  readonly #definition: Definition;
  readonly #frames = new Map<number, { readonly called: number; ended: boolean }>();

  constructor(definition: Definition) {
    this.#definition = definition;
  }

  /** What the reader can't place of `event`, the stream's next. */
  misplaced(event: RecordEvent): string[] {
    if (event.kind === 'restored') {
      return [];
    }
    return event.kind === 'call' ? this.#called(event) : this.#within(event);
  }

  #named(called: number): string {
    return this.#definition.functions[called]?.name ?? `function ${called}`;
  }

  #called(event: Told<'call'>): string[] {
    const entry = this.#definition.functions[event.function];
    const name = this.#named(event.function);
    const issues = [
      ...(this.#frames.has(event.frame) ? [`frame ${event.frame} is told twice`] : []),
      ...(event.parent !== undefined && !this.#frames.has(event.parent)
        ? [`${name} is called by a frame never told`]
        : []),
      ...(entry === undefined || isToldByStatement(entry) === event.library
        ? [`${name} is told as ${event.library ? 'library' : "the person's"} code`]
        : []),
    ];
    this.#frames.set(event.frame, { called: event.function, ended: false });
    return issues;
  }

  #within(event: Exclude<RecordEvent, Told<'call' | 'restored'>>): string[] {
    const frame = this.#frames.get(event.frame);
    if (frame === undefined) {
      return [`a ${event.kind} of a frame never told`];
    }
    const name = this.#named(frame.called);
    const issues = frame.ended ? [`a ${event.kind} of ${name} after it ended`] : [];
    if (event.kind === 'return' || event.kind === 'unwound') {
      frame.ended = true;
      return issues;
    }
    const entry = this.#definition.functions[frame.called];
    if (event.kind === 'of') {
      // What a future made inside it is of is a library frame's alone to say (events.ts).
      const library = entry !== undefined && !isToldByStatement(entry);
      return library ? issues : [...issues, `an of in the person's code, ${name}`];
    }
    if (entry === undefined || !isToldByStatement(entry)) {
      return [...issues, `a ${event.kind} in library code, ${name}`];
    }
    if (event.kind === 'statement' && entry.instructions[event.at]?.kind !== 'statement') {
      return [...issues, `${name} begins no statement at ${event.at}`];
    }
    if (event.kind === 'set' && entry.variables?.[event.variable] === undefined) {
      return [...issues, `${name} has no variable ${event.variable}`];
    }
    return issues;
  }
}

/** What a reader folding `events`, one stream of `definition`'s run, in order can't place. */
function unreadable(definition: Definition, events: readonly RecordEvent[]): string[] {
  const reading = new Reading(definition);
  return events.flatMap((event, at) => reading.misplaced(event).map((issue) => `${at}: ${issue}`));
}

async function recordsAlike(_: undefined, { subject }: { readonly subject: ProgramSubject }) {
  definitionIssues(reloweredOf(subject, recordingLowering));
  const streams = new Map<string, RecordEvent[]>();
  const recorded = await observedWith(subject, {
    relowering: recordingLowering,
    observing: {
      recording: ({ name, durable }) => {
        const events = memo(streams, `${name} ${durable ? 'durable' : 'live'}`, () => []);
        return (event) => {
          // What was told since the last commit never happened (events.ts `restored`).
          if (event.kind === 'restored') {
            events.length = event.kept;
          }
          events.push(event);
        };
      },
    },
  });
  expect(recorded).toEqual(await observedOf(subject));
  const definition = reloweredOf(subject, recordingLowering);
  let told = 0;
  for (const [stream, events] of streams) {
    expect(unreadable(definition, events), stream).toEqual([]);
    told += events.length;
  }
  return told;
}

export const recordedRun: Check = { holds: { stating: recordsAlike, example: recordsAlike } };

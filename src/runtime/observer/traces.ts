/**
 * A trace's text, written and read back (§12): one line a frame, `at <function> (<location>)`,
 * innermost first. A trace is text wherever it is kept, an `Error`'s `trace` and a snapshot's among
 * them, so what shows one as lines to go to reads the text. The writer and the reader are here
 * together, held to each other by a property (traces.test.ts): a
 * spelling changed in one alone fails it.
 *
 * A line that names no source line is kept as its text: a frame of a build that keeps no line
 * starts, whose location is its module alone, or whatever a host put in a trace of its own.
 */

import { type Site, siteOf } from './sites.ts';

/** A line of a trace: a frame standing at a source line, or text that names none. */
export type TraceLine =
  | { readonly kind: 'frame'; readonly site: Site }
  | { readonly kind: 'text'; readonly text: string };

/** The line of a frame of `function_` standing at `location` (foundation/text/locations.ts). */
export const frameLine = (function_: string, location: string): string =>
  `at ${function_} (${location})`;

/**
 * A function is named up to the first ` (`: no name a build gives holds one. A path may hold any of the
 * other line terminators, which end no line of a trace.
 */
const frame = /^at (?<function>.+?) \((?<module>.+):(?<line>\d+):(?<column>\d+)\)$/su;

function lineRead(text: string): TraceLine {
  const { function: function_, module, line, column } = frame.exec(text)?.groups ?? {};
  return function_ === undefined || module === undefined
    ? { kind: 'text', text }
    : { kind: 'frame', site: siteOf(function_, module, Number(line), Number(column)) };
}

/** The lines of the trace `trace`, each a frame where it names a source line; none of an empty one. */
export const traceLines = (trace: string): readonly TraceLine[] =>
  trace
    .split('\n')
    .filter((text) => text !== '')
    .map(lineRead);

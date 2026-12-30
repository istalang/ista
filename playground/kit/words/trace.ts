/**
 * A failure's trace as the runtime writes it, read back into the lines it names: `at <function>
 * (<module>:<line>:<column>)` a line, innermost first. So a page leads to each line of the
 * person's code the failure passed through, where the raw text led nowhere.
 *
 * A line that is no such frame is kept as its text: a host module's own stack, a message of
 * several lines.
 */

import type { Site } from '@istalang/ista/playground';

export type TraceLine =
  | { readonly kind: 'frame'; readonly site: Site }
  | { readonly kind: 'text'; readonly text: string };

const frame = /^\s*at (?<function>\S.*?) \((?<module>.+):(?<line>\d+):(?<column>\d+)\)\s*$/u;

function lineRead(text: string): TraceLine {
  const { function: function_, module, line, column } = frame.exec(text)?.groups ?? {};
  return function_ === undefined || module === undefined
    ? { kind: 'text', text }
    : {
        kind: 'frame',
        site: { function: function_, module, line: Number(line), column: Number(column) },
      };
}

/** The lines of `trace`, each a frame where it names one; none of an empty trace. */
export const traceLines = (trace: string): readonly TraceLine[] =>
  trace
    .split('\n')
    .filter((text) => text.trim() !== '')
    .map(lineRead);

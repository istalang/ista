/**
 * A build's numbers in the statement record as what a page shows: a function and a variable by
 * name, a statement by its place (build/record-names.ts holds what they are read from).
 *
 * - **A statement's place is found when read,** from its offset and its module's line starts: a
 *   run tells millions of statements, and a page reads a screen of them.
 * - A number the build doesn't hold is shown as the number, never refused: a record outlives
 *   nothing of its build, so one is a bug to see, not to hide.
 */

import type { Site } from '../../../runtime/observer/sites.ts';
import { siteAt } from '../../../runtime/observer/sites.ts';
import type { RecordNames } from '../../build/record-names.ts';

/** The name of function `index`, as a trace names it. */
export const functionName = ({ sources }: RecordNames, index: number): string =>
  sources.functions[index]?.name ?? `function ${index}`;

/** The name of function `index` of the build named by `names`; its number with none. */
export const functionNamed = (names: RecordNames | undefined, index: number): string =>
  names === undefined ? `function ${index}` : functionName(names, index);

/** The name of the variable at `position` among function `index`'s. */
export const variableName = ({ sources }: RecordNames, index: number, position: number): string =>
  sources.functions[index]?.variables?.[position] ?? `variable ${position}`;

/**
 * The module a line of function `index` is of, as a site names one; none for one of no module
 * known, and for a block that is one call alone (`soleCalls`): what begins a context or a job is
 * written on the line that started it, and is no line of what the context or job runs.
 */
export function lineModule(names: RecordNames | undefined, index: number): string | undefined {
  const module = names?.soleCalls[index] === undefined ? names?.functionModules[index] : undefined;
  return module === undefined ? undefined : names?.modules[module];
}

/** Where instruction `at` of function `index` stands; none for one that is no code. */
export function statementSite(names: RecordNames, index: number, at: number): Site | undefined {
  const source = names.sources.functions[index];
  const module = names.functionModules[index];
  const lineStarts = module === undefined ? undefined : names.sources.lineStarts[module];
  const id = module === undefined ? undefined : names.modules[module];
  if (source === undefined || lineStarts === undefined || id === undefined) {
    return undefined;
  }
  return siteAt(source.name, id, lineStarts, source.offsets[at] ?? source.offset);
}

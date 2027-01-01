/**
 * A build's numbers in the statement record as what a page shows: a function and a variable by
 * name, a statement by its place (build/record-names.ts holds what they are read from).
 *
 * - **A statement's place is found when read,** from its offset and its module's line starts: a
 *   run tells millions of statements, and a page reads a screen of them.
 * - A number the build doesn't hold is shown as the number, never refused: a record outlives
 *   nothing of its build, so one is a bug to see, not to hide.
 */

import { memo } from '../../../foundation/structures/memo/index.ts';
import type { Site } from '../../../runtime/observer/sites.ts';
import { siteAt, standingOn } from '../../../runtime/observer/sites.ts';
import type { RecordNames } from '../../build/record-names.ts';
import { standingAt } from '../../history/steps/spots.ts';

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

type Stands = NonNullable<RecordNames['sources']['functions'][number]['stands']>;

/** By a function's stands, which a build never changes: each by its instruction. */
const standsByInstruction = new WeakMap<Stands, ReadonlyMap<number, Stands[number]>>();

const standAt = (stands: Stands, at: number): Stands[number] | undefined =>
  memo(standsByInstruction, stands, () => new Map(stands.map((stand) => [stand[0], stand]))).get(
    at,
  );

/** What places a step of function `index`: its name, its module's and that module's line starts. */
function placing(names: RecordNames, index: number) {
  const source = names.sources.functions[index];
  const module = names.functionModules[index];
  const lineStarts = module === undefined ? undefined : names.sources.lineStarts[module];
  const id = module === undefined ? undefined : names.modules[module];
  return source === undefined || lineStarts === undefined || id === undefined
    ? undefined
    : { source, lineStarts, id };
}

/** The site of `offset` of what `placed` places, standing on `stand`'s words where one is given. */
function sitedAt(
  { source, lineStarts, id }: NonNullable<ReturnType<typeof placing>>,
  offset: number,
  stand: Stands[number] | undefined,
): Site {
  const site = siteAt(source.name, id, lineStarts, offset);
  return stand === undefined ? site : standingOn(site, lineStarts, [stand[1], stand[2]]);
}

/**
 * Where the call written at instruction `at` of function `index` is stood on, at its own words
 * (codegen/debug/stands.ts); none for a call no step stands at: one its statement or another call
 * stands for.
 */
export function standSite(names: RecordNames, index: number, at: number): Site | undefined {
  const placed = placing(names, index);
  const stand = placed?.source.stands && standAt(placed.source.stands, at);
  return placed === undefined || stand === undefined ? undefined : sitedAt(placed, stand[1], stand);
}

/**
 * Where the statement at instruction `at` of function `index` is, as a breakpoint and a line's
 * values are placed by it, with the words a step stands on there, where the build says them;
 * none for one that is no code.
 */
export function statementSite(names: RecordNames, index: number, at: number): Site | undefined {
  const placed = placing(names, index);
  if (placed === undefined) {
    return undefined;
  }
  const { source } = placed;
  const stand = source.stands && standAt(source.stands, at);
  return sitedAt(placed, source.offsets[at] ?? source.offset, stand);
}

/**
 * Where a frame of function `index` stands, at the statement at its instruction `at`, having
 * written the call at `wrote` since, if any: on the words of the last stand it began, that call's
 * or else the statement's own, and at where they begin (`standingAt`). The one answer of where a
 * frame, and so a stop, stands.
 */
export function frameSite(
  names: RecordNames,
  index: number,
  { at, wrote }: { readonly at: number; readonly wrote: number | undefined },
): Site | undefined {
  const statement = statementSite(names, index, at);
  const written = wrote === undefined ? undefined : standSite(names, index, wrote);
  const words = written?.words ?? statement?.words;
  return statement === undefined || words === undefined ? statement : standingAt(statement, words);
}

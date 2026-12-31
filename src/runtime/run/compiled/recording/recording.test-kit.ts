/**
 * A recording build run with somebody listening, for the tests of the record: each stream kept as
 * whoever folds it would keep it, and printed one line an event, so a test reads a run in order.
 */

import { recordingBuild } from '../../../../compiler/recording.test-kit.ts';
import { encodeDefinition } from '../../../../definition/definition.ts';
import type { FunctionDefinition } from '../../../../definition/tables/functions.ts';
import type { Definition } from '../../../../definition/tables/index.ts';
import { isOfLibrary } from '../../../../foundation/language/names/code-owner.ts';
import { memo } from '../../../../foundation/structures/memo/index.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { positionIn } from '../../../../foundation/text/line-map.ts';
import { hearing } from '../../../observer/observer.test-kit.ts';
import type { RunObserver } from '../../../observer/observer.ts';
import type { RecordEvent, Shown } from '../../../observer/record.ts';
import type { Ran } from '../../../observer/runs.ts';
import { type TestRuntime, testRuntime } from '../../../runtime.test-kit.ts';

/** A recording build's program, deployed where every stream is listened to. */
export interface RecordedProgram {
  readonly definition: Definition;
  readonly test: TestRuntime;
  /** The stream of the live run named `instance`, or of the durable instance, printed. */
  readonly printed: (instance: string, kind?: 'live' | 'durable') => string[];
  readonly events: (instance: string, kind?: 'live' | 'durable') => readonly RecordEvent[];
  /** Of `events`, those of the program's own frames, no library's. */
  readonly own: (instance: string, kind?: 'live' | 'durable') => readonly RecordEvent[];
}

/**
 * A listener keeping every stream as whoever folds it holds it, each by its instance's name and
 * `durable` or `live`, a job's by its instance's and `job`, its number and its attempt: what stands
 * of it, a `restored` dropping what never happened.
 */
const streamName = (of: Ran): string =>
  of.kind === 'job'
    ? `${of.instance} job ${String(of.job)} ${String(of.attempt)}`
    : `${of.name} ${of.kind === 'instance' ? 'durable' : 'live'}`;

export function keptStreams(): {
  readonly streams: ReadonlyMap<string, readonly RecordEvent[]>;
  readonly observer: RunObserver;
} {
  const streams = new Map<string, RecordEvent[]>();
  const recording: RunObserver['recording'] = (of) => {
    const events = memo(streams, streamName(of), () => []);
    return (event) => {
      if (event.kind === 'restored') {
        events.length = event.kept;
      }
      events.push(event);
    };
  };
  return { streams, observer: hearing({ recording }) };
}

/** The program `main`, built to record, in a runtime keeping what each of its runs tells. */
export function recordedProgram(
  main: string,
  options: Parameters<typeof testRuntime>[0] = {},
): RecordedProgram {
  const definition = recordingBuild(main);
  const { streams, observer } = keptStreams();
  const test = testRuntime({ ...options, observer });
  const events = (instance: string, kind: 'live' | 'durable' = 'live') =>
    streams.get(`${instance} ${kind}`) ?? [];
  return {
    definition,
    test,
    events,
    own: (instance, kind) => ownEvents(definition, events(instance, kind)),
    printed: (instance, kind) => printedEvents(definition, main, events(instance, kind)),
  };
}

/** Starts `recorded`'s `main` as the live run "main", to its end. */
export async function runMain(recorded: RecordedProgram): Promise<void> {
  await recorded.test.runtime.deploy(encodeDefinition(recorded.definition)).start('main', {});
}

/** Those of `events` of a frame of the program's own code, no library's. */
function ownEvents(definition: Definition, events: readonly RecordEvent[]): readonly RecordEvent[] {
  const own = new Set(
    events.flatMap((event) =>
      event.kind === 'call' && !isOfLibrary(definition.functions[event.function]?.name ?? '')
        ? [event.frame]
        : [],
    ),
  );
  return events.filter((event) => event.kind !== 'restored' && own.has(event.frame));
}

/**
 * `events`, a line each: indented by its frame's depth, a statement by its line and text. A
 * library's call the program's code made is its line and its return's alone, with the calls of the
 * program's within; what else it did, line by line as any code, is left out.
 */
function printedEvents(
  definition: Definition,
  source: string,
  events: readonly RecordEvent[],
): string[] {
  const depths = new Map<number, { readonly entry: FunctionDefinition; readonly depth: number }>();
  const frameOf = (frame: number) => depths.get(frame) ?? unreachable(`Frame ${frame} is untold.`);
  const isLibrary = (frame: number | undefined) =>
    frame !== undefined && isOfLibrary(frameOf(frame).entry.name);
  /** The frames printed: the program's own, and a library's it called. */
  const shown = new Set<number>();
  const isShown = (event: RecordEvent) => {
    if (event.kind === 'restored') {
      return true;
    }
    if (event.kind === 'call') {
      const isOwn = !isOfLibrary(definition.functions[event.function]?.name ?? '');
      if (isOwn || !isLibrary(event.parent)) {
        shown.add(event.frame);
      }
    } else if (event.kind === 'statement' || event.kind === 'set') {
      return !isLibrary(event.frame);
    }
    return shown.has(event.frame);
  };
  /** How many lines were printed of the first events, by how many events. */
  const linesOf: number[] = [];
  const all: string[] = [];
  for (const event of events) {
    linesOf.push(all.length);
    const isPrinted = isShown(event);
    // Every call is read, printed or not: what is within it is indented under it.
    const line = isPrinted || event.kind === 'call' ? [printed(event)] : [];
    all.push(...line.filter(() => isPrinted));
  }
  return all;
  function printed(event: RecordEvent): string {
    if (event.kind === 'restored') {
      return `restored, ${linesOf[event.kept]} kept`;
    }
    if (event.kind === 'call') {
      const depth = event.parent === undefined ? 0 : frameOf(event.parent).depth + 1;
      const entry = definition.functions[event.function] ?? unreachable('No such function.');
      depths.set(event.frame, { entry, depth });
      const inputs = event.inputs?.map((each) => printedValue(definition, each)).join(', ');
      return `${'  '.repeat(depth)}> ${entry.name}(${inputs ?? '…'})`;
    }
    const { entry, depth } = frameOf(event.frame);
    return `${'  '.repeat(depth)}${printedWithin({ definition, source }, entry, event)}`;
  }
}

/** `event` of a frame of `entry`, as its line reads past the frame's indent. */
function printedWithin(
  { definition, source }: { readonly definition: Definition; readonly source: string },
  entry: FunctionDefinition,
  event: Exclude<RecordEvent, { readonly kind: 'restored' | 'call' }>,
): string {
  if (event.kind === 'return') {
    return `< ${entry.name} ${printedValue(definition, event.value)}`;
  }
  if (event.kind === 'unwound') {
    return `x ${entry.name}`;
  }
  if (event.kind === 'of') {
    return `~ ${entry.name} of ${event.of.kind}`;
  }
  const code = entry.kind === 'code' ? entry : unreachable(`${entry.name} is no code.`);
  if (event.kind === 'set') {
    const variable = code.variables?.[event.variable]?.name ?? unreachable('No such variable.');
    return `    ${variable} = ${printedValue(definition, event.value)}`;
  }
  const offset = code.spans[event.at]?.start ?? unreachable('A statement without a span.');
  const starts = definition.modules[code.module]?.lineStarts ?? unreachable('No such module.');
  const { line } = positionIn(starts, offset);
  return `  ${line + 1}| ${(source.split('\n')[line] ?? '').trim()}`;
}

/** `value` as a test reads it: what was cut said by how much is left out. */
function printedValue(definition: Definition, value: Shown): string {
  const printed = (each: Shown) => printedValue(definition, each);
  const typeName = (index: number) => definition.types[index]?.name ?? `type ${index}`;
  const more = (shown: number, all: number) => (all > shown ? [`…${all - shown} more`] : []);
  if (value === null) {
    return '()';
  }
  if (typeof value !== 'object') {
    return typeof value === 'string' ? JSON.stringify(value) : String(value);
  }
  switch (value.kind) {
    case 'absent':
      return '-';
    case 'cut':
      return '…';
    case 'text':
      return `${JSON.stringify(value.start)}…${value.length - value.start.length} more`;
    case 'integer':
      return `${value.negative ? '-' : ''}…${value.digits} digits`;
    case 'array':
      return `[${[...value.items.map(printed), ...more(value.items.length, value.length)].join(', ')}]`;
    case 'map': {
      const entries = value.entries.map(([key, held]) => `${printed(key)}: ${printed(held)}`);
      return `{${[...entries, ...more(entries.length, value.size)].join(', ')}}`;
    }
    case 'tuple':
      return `(${value.items.map(printed).join(', ')})`;
    case 'struct':
      return `${typeName(value.type)}{${value.fields.map(printed).join(', ')}}`;
    case 'variant':
      return `${typeName(value.type)}.${value.variant}(${value.fields.map(printed).join(', ')})`;
    case 'function':
      return `fn ${definition.functions[value.function]?.name ?? value.function}`;
    case 'future':
      return `future${value.of === undefined ? '' : ` of ${value.of.kind}`}${value.frame === undefined ? '' : ` frame ${value.frame}`}`;
    case 'instance':
      return `instance ${printed(value.name)}`;
    case 'shared':
      return `shared ${typeName(value.type)} ${printed(value.value)}`;
    default:
      return 'object';
  }
}

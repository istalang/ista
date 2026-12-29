/**
 * A recording build run with somebody listening, for the tests of the record: each stream kept as
 * whoever folds it would keep it, and printed one line an event, so a test reads a run in order.
 */

import { recordingBuild } from '../../../../compiler/recording.test-kit.ts';
import { encodeDefinition } from '../../../../definition/definition.ts';
import type { FunctionDefinition } from '../../../../definition/tables/functions.ts';
import type { Definition } from '../../../../definition/tables/index.ts';
import { memo } from '../../../../foundation/structures/memo/index.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { positionIn } from '../../../../foundation/text/line-map.ts';
import { type TestRuntime, testRuntime } from '../../../runtime.test-kit.ts';
import type { RecordEvent, Shown } from './events.ts';
import { Recording } from './recording.ts';

/** A recording build's program, deployed where every stream is listened to. */
export interface RecordedProgram {
  readonly definition: Definition;
  readonly test: TestRuntime;
  /** The stream of the live run named `instance`, or of the durable instance, printed. */
  readonly printed: (instance: string, kind?: 'live' | 'durable') => string[];
  readonly events: (instance: string, kind?: 'live' | 'durable') => readonly RecordEvent[];
}

/** The program `main`, built to record, in a runtime keeping what each of its runs tells. */
export function recordedProgram(
  main: string,
  options: Parameters<typeof testRuntime>[0] = {},
): RecordedProgram {
  const definition = recordingBuild(main);
  const streams = new Map<string, { readonly events: RecordEvent[]; readonly to: Recording }>();
  const stream = (name: string, durable: boolean) =>
    memo(streams, `${name} ${durable ? 'durable' : 'live'}`, () => {
      const events: RecordEvent[] = [];
      const to = new Recording((event) => {
        // What was told since the last commit never happened (events.ts `restored`).
        if (event.kind === 'restored') {
          events.length = event.kept;
        }
        events.push(event);
      });
      return { events, to };
    });
  const test = testRuntime({
    ...options,
    recording: ({ name, durable }) => stream(name, durable).to,
  });
  const events = (instance: string, kind: 'live' | 'durable' = 'live') =>
    streams.get(`${instance} ${kind}`)?.events ?? [];
  return {
    definition,
    test,
    events,
    printed: (instance, kind) => printedEvents(definition, main, events(instance, kind)),
  };
}

/** Starts `recorded`'s `main` as the live run "main", to its end. */
export async function runMain(recorded: RecordedProgram): Promise<void> {
  await recorded.test.runtime.deploy(encodeDefinition(recorded.definition)).start('main', {});
}

/** `events`, a line each: indented by its frame's depth, a statement by its line and text. */
export function printedEvents(
  definition: Definition,
  source: string,
  events: readonly RecordEvent[],
): string[] {
  const depths = new Map<number, { readonly entry: FunctionDefinition; readonly depth: number }>();
  const frameOf = (frame: number) => depths.get(frame) ?? unreachable(`Frame ${frame} is untold.`);
  return events.map((event) => {
    if (event.kind === 'restored') {
      return `restored, ${event.kept} kept`;
    }
    if (event.kind === 'call') {
      const depth = event.parent === undefined ? 0 : frameOf(event.parent).depth + 1;
      const entry = definition.functions[event.function] ?? unreachable('No such function.');
      depths.set(event.frame, { entry, depth });
      const inputs = event.inputs?.map((each) => printedValue(definition, each)).join(', ');
      return `${'  '.repeat(depth)}> ${entry.name}(${inputs ?? '…'})${event.library ? ' library' : ''}`;
    }
    const { entry, depth } = frameOf(event.frame);
    return `${'  '.repeat(depth)}${printedWithin({ definition, source }, entry, event)}`;
  });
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
export function printedValue(definition: Definition, value: Shown): string {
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
    case 'shared':
      return `shared ${typeName(value.type)} ${printed(value.value)}`;
    default:
      return 'object';
  }
}

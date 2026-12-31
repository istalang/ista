/**
 * A linked library's code in the record (docs/arch/runtime.md, "The record"): told statement by
 * statement as the person's is, through a block of the person's it calls,
 * a struct of its own computing a default, and a stretch that failed after a save and ran again.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../../test/main-programs.test-kit.ts';
import { lines } from '../../../../compiler/parser/parse.test-kit.ts';
import { recordingBuild } from '../../../../compiler/recording.test-kit.ts';
import { encodeDefinition } from '../../../../definition/definition.ts';
import type { Definition } from '../../../../definition/tables/index.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { positionIn } from '../../../../foundation/text/line-map.ts';
import type { RecordEvent } from '../../../observer/record.ts';
import { testRuntime } from '../../../runtime.test-kit.ts';
import { keptStreams } from './recording.test-kit.ts';

const main = lines(
  runtimeImport,
  "from '/lib/kit/api' import each, Box, slow",
  'live async fn main() -> Int:',
  '  let seen = 0',
  '  each([1, 2], fn(x: Int): { seen += x; () })',
  '  const box = Box{}',
  '  const rt = await runtime.Runtime.open(runtime.hostStore())',
  '  _ = await rt.call("c") slow(200)',
  '  seen + box.size',
);

const library = lines(
  "from '/std/time' import * as time",
  'struct Box { size: Int = if one() > 0: 1 else: 2 }',
  'fn one() -> Int: 1',
  'fn each(items: Array<Int>, run: fn(Int) -> Unit):',
  '  for item in items:',
  '    run(item)',
  'ista async fn slow(by: Int) -> Int:',
  '  let before = by + 1',
  '  await time.delay(1s)',
  '  let after = before + 1',
  '  if after > 100: panic("too many")',
  '  after',
);

/** A line of the std's code. */
const ofStd = /^(?:[>x] )?\/std\//u;

/** Where the statement at instruction `at` of entry `index` stands: its module and line. */
function lineOf(definition: Definition, index: number, at: number): string {
  const entry = definition.functions[index];
  const code = entry?.kind === 'code' ? entry : unreachable(`Entry ${index} holds no code.`);
  const module = definition.modules[code.module] ?? unreachable('An entry is of no module.');
  const { line } = positionIn(module.lineStarts ?? [], code.spans[at]?.start ?? 0);
  return `${module.id}:${line + 1}`;
}

/** `events` a line each: a call by its name, a statement by its line; what they changed left out, and what the std ran. */
function printed(definition: Definition, events: readonly RecordEvent[]): string[] {
  const called = new Map<number, number>();
  const nameOf = (index: number) => definition.functions[index]?.name ?? '';
  const all = events.flatMap((event) => {
    switch (event.kind) {
      case 'call':
        called.set(event.frame, event.function);
        return [`> ${nameOf(event.function)}`];
      case 'statement':
        return [lineOf(definition, called.get(event.frame) ?? -1, event.at)];
      case 'unwound':
        return [`x ${nameOf(called.get(event.frame) ?? -1)}`];
      case 'restored':
        return ['restored'];
      default:
        return [];
    }
  });
  return all.filter((line) => !ofStd.test(line) || line.includes('panic'));
}

/** The program run to its end, every stream kept, each printed as it stands when asked. */
async function ran() {
  const definition = recordingBuild(main, { '/lib/kit/api': library });
  const { streams, observer } = keptStreams();
  const test = testRuntime({ observer });
  await test.runtime.deploy(encodeDefinition(definition)).start('main', {});
  return { test, told: (stream: string) => printed(definition, streams.get(stream) ?? []) };
}

describe("a linked library's code", () => {
  it("is told by its own lines around the person's block it runs, a struct's defaults as a frame", async () => {
    const { told } = await ran();
    const block = ['> /pkg/main.main.lambda', '/pkg/main:5', '/pkg/main:5', '/pkg/main:5'];
    const events = told('main live');
    expect(events.slice(0, events.indexOf('/pkg/main:7'))).toEqual([
      '> /pkg/main.main',
      '/pkg/main:4',
      '/pkg/main:5',
      '> /lib/kit/api.each',
      // The loop's line where it stands, then once per pass.
      '/lib/kit/api:5',
      ...['/lib/kit/api:5', '/lib/kit/api:6', ...block],
      ...['/lib/kit/api:5', '/lib/kit/api:6', ...block],
      '/lib/kit/api:5',
      '/pkg/main:6',
      // Built, not written: no line of its own, unlike the function its default calls.
      '> /lib/kit/api.Box',
      '> /lib/kit/api.one',
      '/lib/kit/api:3',
    ]);
  });

  it('is told once where its stretch failed after a save and ran again', async () => {
    const { test, told } = await ran();
    const failed = told('c durable');
    const resumed = failed.indexOf('/lib/kit/api:10');
    expect(failed.slice(resumed)).toEqual([
      '/lib/kit/api:10',
      '/lib/kit/api:11',
      '/lib/kit/api:11',
      '> /std/prelude.panic',
      'x /std/prelude.panic',
      'x /lib/kit/api.slow',
    ]);
    await test.runtime.retry('c');
    expect(told('c durable')).toEqual([
      ...failed.slice(0, resumed),
      'restored',
      ...failed.slice(resumed),
    ]);
  });
});

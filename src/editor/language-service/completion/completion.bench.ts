/**
 * How long a completion request takes, measured with `npm run bench` and kept out of
 * `npm run verify`, as an edit's diagnostics are (../edit.bench.ts, whose modules and edit these
 * are). A request comes right after the keystroke that asks for it, before the edit's diagnostics,
 * so what is timed is the new text to its completions, on the 15 ms an edit is budgeted
 * (docs/work/done/m6-m7/incremental-checking.md); the request alone, the module checked, is timed
 * beside it, with where it goes: reading the cursor, deciding its place (place.ts), and the rest,
 * the place's offers and their presentation.
 *
 * The cursors are written into the module, at the start of the first body whose statements are
 * indented by two: a name being typed where a statement starts, the case a typed letter asks for
 * and the commonest, nothing written there yet, and a member's name after the first `.` a body
 * calls a method through.
 */

import { test as it } from 'vitest';
import { built } from '../../../../test/built-modules.test-kit.ts';
import {
  benchModule,
  benchWorkspace,
  editedOf,
  largeModule,
  smallModule,
} from '../bench-modules.test-kit.ts';

const { completionsAt } = await built<typeof import('./index.ts')>(
  'editor/language-service/completion/index.js',
);
const { cursorAt } = await built<typeof import('./cursor.ts')>(
  'editor/language-service/completion/cursor.js',
);
const { placeAt } = await built<typeof import('./place.ts')>(
  'editor/language-service/completion/place.js',
);
const { checkedModule } = await built<typeof import('../reading/checked-module.ts')>(
  'editor/language-service/reading/checked-module.js',
);

/** A function's header followed by its first statement, indented by two. */
const bodyStart = /^fn .*:\n(?= {2}\w)/mu;

/** A member called in a body: the `.` between a name and the method called on it. */
const memberRead = /(?<=^ {2}.*\b[a-z]\w*)\.(?=[a-z]\w*\()/mu;

/** `text` with `line` written as its first body's first statement, and the offset of that line's end. */
function written(text: string, line: string): { readonly text: string; readonly offset: number } {
  const match = bodyStart.exec(text);
  const at = (match?.index ?? 0) + (match?.[0].length ?? 0);
  return { text: `${text.slice(0, at)}${line}\n${text.slice(at)}`, offset: at + line.length };
}

/** The cursors timed: each a text and the offset asked at. */
const cursors = {
  'a name being typed where a statement starts': (text: string) => written(text, '  de'),
  'a statement about to start': (text: string) => written(text, '  '),
  "a member's name after its `.`": (text: string) => ({
    text,
    offset: (memberRead.exec(text)?.index ?? 0) + 1,
  }),
};

const fixtures = [smallModule, largeModule].flatMap(({ text, title }) =>
  Object.entries(cursors).map(([cursor, at]) => ({ title, cursor, ...at(text) })),
);

const runs = { time: 0, iterations: 30, warmupTime: 0, warmupIterations: 5 };

/** The median of `times`, in milliseconds, as an annotation reads. */
function median(times: readonly number[]): string {
  return (times.toSorted((a, b) => a - b)[Math.floor(times.length / 2)] ?? 0).toFixed(1);
}

it.for(fixtures)('$cursor of $title', async ({ text, offset }, { annotate, bench, expect }) => {
  const edited = editedOf(text);
  const open = benchWorkspace();
  open.write(benchModule, text);
  open.diagnosticsOf(benchModule);
  expect(edited).not.toBe(text);
  expect(completionsAt(open.program, benchModule, offset).items.length).toBeGreaterThan(0);
  let next = edited;
  const edit = () => {
    open.write(benchModule, next);
    next = next === edited ? text : edited;
  };
  const asked = await bench('new text to completions', () => {
    edit();
    completionsAt(open.program, benchModule, offset);
  }).run(runs);
  const checkedFirst = {
    beforeEach: () => {
      edit();
      open.diagnosticsOf(benchModule);
    },
  };
  const alone = await bench('the request alone, its module checked', checkedFirst, () => {
    completionsAt(open.program, benchModule, offset);
  }).run(runs);
  const read: number[] = [];
  const placed: number[] = [];
  for (let run = 0; run < runs.iterations; run += 1) {
    checkedFirst.beforeEach();
    const checked = checkedModule(open.program, benchModule);
    if (checked !== undefined) {
      const start = performance.now();
      const cursor = cursorAt(checked, offset, undefined, []);
      const atCursor = performance.now();
      placeAt(cursor);
      read.push(atCursor - start);
      placed.push(performance.now() - atCursor);
    }
  }
  await annotate(
    `median ${asked.latency.p50.toFixed(1)} ms from the new text; the request alone ` +
      `${alone.latency.p50.toFixed(1)} ms, of which reading the cursor is ${median(read)} ms ` +
      `and deciding its place ${median(placed)} ms`,
  );
});

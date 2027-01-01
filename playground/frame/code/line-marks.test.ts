/**
 * The marks on the lines of code (line-marks.ts), by what a test of the whole page by hand once
 * found wrong: an error of code no build ever took is on
 * its line all the same (B9), a line a link went to has a mark of its own that hides nothing the
 * run says (W1), and a value beside a line is one piece the editor never cuts in two (W9).
 */

import type { EventBody, RecordedStep, Site } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { marksIn } from '../../editor/marks/editor-marks.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { builds, waiting } from '../../panels/testing/leave.test-kit.ts';
import { lookedMarks, standingMarks, withLink } from './line-marks.ts';

const module = '/pkg/main';

const site = (line: number): Site => ({
  function: `${module}.main`,
  module,
  line,
  column: 3,
});

/** What the page holds once `events` are told. */
function viewedAfter(...events: readonly EventBody[]) {
  const script = scripted();
  script.tell(...events);
  return script.view.get();
}

describe('the marks as the program stands', () => {
  it('put an error on its line where no build has worked yet', () => {
    const viewed = viewedAfter(builds.neverWorked);
    expect(viewed.build?.taken).toBeUndefined();
    const [error] = viewed.build?.diagnostics ?? [];
    const line = error?.at?.line ?? -1;
    expect([...marksIn(standingMarks(viewed, undefined), module).marked]).toEqual([
      [line, 'error'],
    ]);
  });
});

describe('the line a link went to', () => {
  const marks = (marked: readonly (readonly [number, 'at' | 'ran' | 'replay' | 'fail'])[]) => ({
    byModule: new Map([[module, { marked: new Map(marked), values: new Map() }]]),
  });
  const link = { module, line: 7, column: 1 };
  const markOf = (of: ReturnType<typeof withLink>) => marksIn(of, module).marked.get(link.line);

  it('has a mark of its own, also on a line that only ran', () => {
    expect(markOf(withLink(marks([]), link))).toBe('link');
    expect(markOf(withLink(marks([[7, 'ran']]), link))).toBe('link');
  });

  it.each(['at', 'replay', 'fail'] as const)(
    'leaves a line marked `%s` as the run says it',
    (said) => {
      expect(markOf(withLink(marks([[7, said]]), link))).toBe(said);
    },
  );

  it('is marked in a file the run marks nothing in, and nowhere with no link', () => {
    const elsewhere = { module: '/pkg/hr', line: 2, column: 1 };
    expect(marksIn(withLink(marks([]), elsewhere), '/pkg/hr').marked.get(2)).toBe('link');
    expect(markOf(withLink(marks([]), undefined))).toBeUndefined();
  });

  it('is not the line a context awaits on: at the present that line says so still', () => {
    const viewed = viewedAfter(...waiting);
    const awaited = [...marksIn(standingMarks(viewed, undefined), module).marked].find(
      ([, mark]) => mark === 'at',
    );
    expect(awaited).toBeDefined();
    const [line = -1] = awaited ?? [];
    const linked = { ...viewed, source: { module, line, column: 1 } };
    expect(marksIn(standingMarks(linked, undefined), module).marked.get(line)).toBe('at');
  });
});

describe('a value beside a line', () => {
  /** The most Monaco draws in one piece: a longer text after a line is cut in two boxes. */
  const onePiece = 48;
  const long = 'x'.repeat(200);
  const steps: readonly RecordedStep[] = [
    {
      step: 0,
      frame: 1,
      kind: 'call',
      function: `${module}.main()`,
      parent: undefined,
      inputs: [],
    },
    {
      step: 1,
      frame: 1,
      kind: 'statement',
      site: site(3),
      changed: [{ name: 'note', value: long }],
      over: 2,
    },
    {
      step: 2,
      frame: 1,
      kind: 'statement',
      site: site(4),
      changed: [{ name: 'n', value: { kind: 'int', text: '7' } }],
      over: 3,
    },
    { step: 3, frame: 1, kind: 'statement', site: site(5), changed: [] },
  ];
  const { values } = marksIn(
    lookedMarks(steps, site(5), () => 'a future'),
    module,
  );

  it('is cut short to one piece, saying that it goes on', () => {
    const [written = ''] = values.get(3) ?? [];
    expect(written.length).toBeLessThanOrEqual(onePiece);
    expect(written.startsWith('note = "xxx')).toBe(true);
    expect(written.endsWith('…')).toBe(true);
  });

  it('is written whole where it is short', () => {
    expect(values.get(4)).toEqual(['n = 7']);
  });
});

describe('the words stood on', () => {
  const words = { from: { line: 5, column: 13 }, to: { line: 8, column: 4 } };
  const stood: Site = { ...site(5), words };

  it('are marked in their own file over its lines, as the program stands and in a replay', () => {
    const standing = standingMarks(viewedAfter(), stood);
    expect(marksIn(standing, module).words).toEqual({ words, mark: 'at' });
    expect(marksIn(standing, module).marked.get(5)).toBe('at');
    const replayed = lookedMarks([], stood, () => 'a future');
    expect(marksIn(replayed, module).words).toEqual({ words, mark: 'replay' });
    expect(marksIn(replayed, module).marked.get(5)).toBe('replay');
    expect(marksIn(replayed, '/pkg/other').words).toBeUndefined();
  });

  it('are none where the step stood on says no words: its line alone is marked', () => {
    const replayed = lookedMarks([], site(5), () => 'a future');
    expect(marksIn(replayed, module).words).toBeUndefined();
    expect(marksIn(replayed, module).marked.get(5)).toBe('replay');
  });

  it('stay as the line a link went to is marked', () => {
    const linked = withLink(
      lookedMarks([], stood, () => 'a future'),
      { module, line: 9, column: 1 },
    );
    expect(marksIn(linked, module).words).toEqual({ words, mark: 'replay' });
  });
});

describe('the values beside a line several steps stand on', () => {
  const int = (text: string) => ({ kind: 'int', text }) as const;
  /** A statement of frame `frame` at `column` of line 3, which wrote `changed`, over by `over`. */
  const statement = (
    step: number,
    at: { readonly frame: number; readonly column: number },
    changed: Readonly<Record<string, string>>,
    over?: number,
  ): RecordedStep => ({
    step,
    frame: at.frame,
    kind: 'statement',
    site: { ...site(3), column: at.column },
    changed: Object.entries(changed).map(([name, text]) => ({ name, value: int(text) })),
    ...(over === undefined ? {} : { over }),
  });
  const valuesOf = (steps: readonly RecordedStep[]) =>
    marksIn(
      lookedMarks(steps, undefined, () => 'a future'),
      module,
    ).values.get(3);

  it('keep what a statement wrote, whatever its block ran on the same line after it began', () => {
    // `const twice = list.map { it * 2 }`: the block's statement, twice, then the line is over.
    const block = { frame: 2, column: 28 };
    const steps = [
      statement(1, { frame: 1, column: 3 }, { twice: '4' }, 4),
      statement(2, block, {}, 3),
      statement(3, block, {}, 4),
      // Another statement, begun as the first was over.
      statement(4, { frame: 1, column: 60 }, {}),
    ];
    expect(valuesOf(steps.slice(0, 3))).toEqual([]);
    expect(valuesOf(steps)).toEqual(['twice = 4']);
  });

  it('say each statement of the line, in the order written, as each last ran', () => {
    // `let a = 1; let b = a + 1`, twice over: a pass of a loop.
    const [first, second] = [
      { frame: 1, column: 3 },
      { frame: 1, column: 14 },
    ];
    const steps = [
      statement(1, first, { a: '1' }, 2),
      statement(2, second, { b: '2' }, 3),
      statement(3, first, { a: '5' }, 4),
      statement(4, second, { b: '6' }, 5),
      statement(5, { frame: 1, column: 30 }, {}),
    ];
    // Begun again and not over yet, the second says nothing: what it wrote last is of a pass ago.
    expect(valuesOf(steps.slice(0, 4))).toEqual(['a = 5']);
    expect(valuesOf(steps.slice(0, 2))).toEqual(['a = 1']);
    expect(valuesOf(steps)).toEqual(['a = 5', 'b = 6']);
  });
});

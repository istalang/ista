/**
 * The marks on the lines of code (line-marks.ts), by what the final test of the page found wrong
 * (docs/work/playground/research/exploratory-qa-2.md): an error of code no build ever took is on
 * its line all the same (B9), a line a link went to has a mark of its own that hides nothing the
 * run says (W1), and a value beside a line is one piece the editor never cuts in two (W9).
 */

import type { EventBody, RecordedStep, Site } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { builds, waiting } from '../../panels/testing/leave.test-kit.ts';
import { lookedMarks, marksIn, standingMarks, withLink } from './line-marks.ts';

const module = '/pkg/main';

const site = (line: number): Site => ({
  function: `${module}.main`,
  module,
  line,
  column: 3,
  whose: 'author',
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
      whose: 'author',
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

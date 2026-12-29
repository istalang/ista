/**
 * Source shown read only (docs/work/playground/design.md §2.1, §10): the lines of a file with
 * their numbers, coloured by the spans the language service gave, and marked where the program
 * stands. What a `file:line` link goes to locally, and what the debugger shows around a line.
 *
 * - **It colours, it never parses:** a span says what its text is (`keyword`, `string`), and a
 *   token of no tone here is plain. Text between spans is plain too.
 * - **A mark is the line's state:** where a context waits (`at`), where the program failed
 *   (`bad`), the step a replay stands on (`replay`), a line a replay already ran (`ran`).
 *   Under a replay the lines it has not run are dimmed.
 * - `old` says the lines are of a build older than the code: every mark is drawn muted.
 */

import type { SourceSpan } from '@istalang/ista/playground';
import { memo, type ReactNode, useMemo } from 'react';
import { type CodeTone, codeTones } from './code-tones.ts';

export type LineMark = 'at' | 'fail' | 'replay' | 'ran' | 'dim';

/** Each colour code is written in, as the class giving it. */
const toneClasses: Readonly<Record<CodeTone, string>> = {
  ice: 'text-ice',
  amber: 'text-amber',
  fn: 'text-fn',
  ink: 'text-ink',
  mute: 'text-mute',
};

/** The class of a span saying its text is a `token`; none for one that is plain. */
const classOf = (token: string): string => {
  const tone = Object.hasOwn(codeTones, token) ? codeTones[token] : undefined;
  return tone === undefined ? '' : toneClasses[tone];
};

const marks: Readonly<Record<LineMark, string>> = {
  at: 'bg-ice-t shadow-[inset_3px_0_0_var(--color-ice)]',
  fail: 'bg-err-t shadow-[inset_3px_0_0_var(--color-err)]',
  replay: 'bg-hover outline-dashed outline-1 -outline-offset-1 outline-ink',
  ran: '',
  dim: 'opacity-70',
};

const strong: ReadonlySet<LineMark> = new Set(['at', 'fail', 'replay', 'ran']);

interface Piece {
  readonly text: string;
  readonly tone: string;
}

/** Each line of `text` as its pieces, a span crossing lines cut at each. */
function linesOf(text: string, spans: readonly SourceSpan[]): Piece[][] {
  const lines: Piece[][] = [[]];
  const add = (piece: string, tone: string) => {
    for (const [at, part] of piece.split('\n').entries()) {
      if (at > 0) {
        lines.push([]);
      }
      if (part !== '') {
        lines.at(-1)?.push({ text: part, tone });
      }
    }
  };
  let from = 0;
  for (const { start, end, token } of [...spans].sort(
    (first, second) => first.start - second.start,
  )) {
    // A span inside one already drawn is left to it.
    if (start >= from) {
      add(text.slice(from, start), '');
      add(text.slice(start, end), classOf(token));
      from = end;
    }
  }
  add(text.slice(from), '');
  return lines;
}

function DrawnLine({
  number,
  pieces,
  mark,
  old,
  values,
}: {
  readonly number: number;
  readonly pieces: readonly Piece[];
  readonly mark: LineMark | undefined;
  readonly old: boolean;
  readonly values: readonly string[] | undefined;
}): ReactNode {
  const drawn = mark === undefined ? '' : marks[mark];
  const muted = old && mark !== undefined && mark !== 'dim';
  return (
    <div
      className={`flex items-center pr-3.5 ${muted ? 'shadow-[inset_3px_0_0_var(--color-line3)]' : drawn}`}
      data-line={number}
      data-mark={mark}
    >
      <span
        className={`w-[46px] flex-none select-none pr-4 text-right small:w-[34px] small:pr-2.5 ${mark !== undefined && strong.has(mark) ? 'text-ink' : 'text-mute opacity-75'}`}
      >
        {number}
      </span>
      <span className="whitespace-pre">
        {pieces.map(({ text, tone }, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a line's pieces have no identity but their place.
          <span className={tone} key={at}>
            {text}
          </span>
        ))}
      </span>
      {values?.map((value) => (
        <span
          className="ml-4 rounded-[5px] border border-line3 border-dashed bg-card px-[7px] text-ink text-xs"
          key={value}
        >
          {value}
        </span>
      ))}
    </div>
  );
}

const SourceLine = memo(DrawnLine);

export function SourceView({
  text,
  spans,
  marked = new Map(),
  values = new Map(),
  rest,
  around,
  old = false,
  boxed = false,
}: {
  readonly text: string;
  readonly spans: readonly SourceSpan[];
  /** Each marked line, by its one-based number. */
  readonly marked?: ReadonlyMap<number, LineMark>;
  /** What a line changed, written beside it: a replay's values. */
  readonly values?: ReadonlyMap<number, readonly string[]>;
  /** The mark of every line `marked` leaves out: a replay dims what it did not run. */
  readonly rest?: LineMark | undefined;
  /** Shows only the lines around this one: two before, two after. */
  readonly around?: number;
  readonly old?: boolean;
  /** A box of its own inside a panel, else the whole of its pane. */
  readonly boxed?: boolean;
}): ReactNode {
  // Kept while the text is: a line is drawn again only when it changed (`SourceLine`).
  const lines = useMemo(() => linesOf(text, spans), [text, spans]);
  const context = 2;
  const first = around === undefined ? 1 : Math.max(1, around - context);
  const last = around === undefined ? lines.length : Math.min(lines.length, around + context);
  return (
    <div
      className={
        boxed
          ? 'overflow-x-auto rounded-[10px] border border-line2 bg-code py-1.5 font-mono text-[12.5px] leading-[1.75]'
          : 'min-w-max py-2.5 font-mono text-[13px] leading-[1.75] small:text-[12.5px]'
      }
    >
      {lines.slice(first - 1, last).map((pieces, at) => {
        const number = first + at;
        return (
          <SourceLine
            key={number}
            mark={marked.get(number) ?? rest}
            number={number}
            old={old}
            pieces={pieces}
            values={values.get(number)}
          />
        );
      })}
    </div>
  );
}

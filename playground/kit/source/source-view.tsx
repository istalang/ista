/**
 * Source shown read only (playground/README.md, Page rules): the lines of a file with
 * their numbers, coloured by the spans the language service gave, and marked where the program
 * stands. What a `file:line` link goes to locally, and what the debugger shows around a line.
 *
 * - **It colours, it never parses:** a span says what its text is (`keyword`, `string`), and a
 *   token of no tone here is plain. Text between spans is plain too.
 * - **A mark is the line's state** (line-mark.ts).
 * - **The margin takes breakpoints** where whoever shows the code does (`dots`, `onMargin`): a press
 *   beside a line's number sets one, or takes it away. By the keyboard those set are reached, and
 *   the line stood on, never every line of a file.
 * - `old` says the lines are of a build older than the code: the run's marks are drawn muted.
 */

import type { SourceSpan } from '@istalang/ista/playground';
import { memo, type ReactNode, useMemo } from 'react';
import { type BreakpointDot, DOT_OFFERED, dotClasses } from './breakpoint-dot.ts';
import { type CodeTone, codeTones } from './code-tones.ts';
import { drawnAs, type LineMark, strong, VALUE_MARK } from './line-mark.ts';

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

/** The margin of the line `number`: its breakpoint, and its number. */
function Margin({
  number,
  isStrong,
  dot,
  onMargin,
}: {
  readonly number: number;
  readonly isStrong: boolean;
  readonly dot: BreakpointDot | undefined;
  readonly onMargin: ((line: number) => void) | undefined;
}): ReactNode {
  const tone = isStrong ? 'text-ink' : 'text-mute opacity-75';
  const shape = 'flex-none select-none pr-4 text-right small:pr-2.5';
  if (onMargin === undefined) {
    return <span className={`${shape} w-[46px] small:w-[34px] ${tone}`}>{number}</span>;
  }
  return (
    <button
      aria-label={`Breakpoint on line ${number}`}
      aria-pressed={dot !== undefined}
      className={`${shape} group relative w-[60px] cursor-pointer border-0 bg-transparent py-0 pl-0 text-inherit small:w-[50px]`}
      onClick={() => onMargin(number)}
      tabIndex={dot !== undefined || isStrong ? 0 : -1}
      type="button"
    >
      <i
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-[18px] ${dot === undefined ? `invisible group-hover:visible ${DOT_OFFERED}` : dotClasses[dot]}`}
        data-dot={dot}
      />
      <span className={tone}>{number}</span>
    </button>
  );
}

function DrawnLine({
  number,
  pieces,
  mark,
  old,
  values,
  dot,
  onMargin,
}: {
  readonly dot: BreakpointDot | undefined;
  readonly onMargin: ((line: number) => void) | undefined;
  readonly number: number;
  readonly pieces: readonly Piece[];
  readonly mark: LineMark | undefined;
  readonly old: boolean;
  readonly values: readonly string[] | undefined;
}): ReactNode {
  return (
    <div
      className={`flex items-center pr-3.5 ${mark === undefined ? '' : drawnAs(mark, old)}`}
      data-line={number}
      data-mark={mark}
    >
      <Margin
        dot={dot}
        isStrong={mark !== undefined && strong.has(mark)}
        number={number}
        onMargin={onMargin}
      />
      <span className="whitespace-pre">
        {pieces.map(({ text, tone }, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a line's pieces have no identity but their place.
          <span className={tone} key={at}>
            {text}
          </span>
        ))}
      </span>
      {values?.map((value) => (
        <span className={VALUE_MARK} data-value="" key={value}>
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
  dots,
  onMargin,
}: {
  /** The breakpoints, by line. */
  readonly dots?: ReadonlyMap<number, BreakpointDot> | undefined;
  /** Sets a breakpoint on a line, or takes it away: the same one from draw to draw. */
  readonly onMargin?: (line: number) => void;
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
            dot={dots?.get(number)}
            key={number}
            mark={marked.get(number) ?? rest}
            number={number}
            old={old}
            onMargin={onMargin}
            pieces={pieces}
            values={values.get(number)}
          />
        );
      })}
    </div>
  );
}

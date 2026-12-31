/**
 * A dense row of a tree or of a list of names and values (the canvas's debugger rows): a mark of
 * where things stand, a name, a value that may be cut short, and a word at its end. A row that
 * leads somewhere is a button.
 *
 * - **The end never takes the row:** it has half at most and is cut past that, so the name before
 *   it is always there to read, however narrow the panel (272 px beside the code).
 * - **What is cut is said whole where the pointer rests** (`hint`, else the words themselves): a
 *   row is one line, and what does not fit on it is not lost.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';

export type RowTone = 'plain' | 'wait' | 'you' | 'fail' | 'mute';

const tones: Readonly<Record<RowTone, string>> = {
  plain: 'text-ink',
  wait: 'text-ice',
  you: 'text-amber',
  fail: 'text-err',
  mute: 'text-mute',
};

/**
 * How a row's title and value share a line too narrow for both: which of the two is cut short,
 * or which is shown whole on as many lines as it takes.
 */
export type RowFit = 'cutValue' | 'wholeTitle' | 'wholeValue';

// Of two cut to one line, the one cut first takes all of the shortage before the other gives
// any, so neither ever runs under the row's end.
const CUT = 'min-w-0 truncate';
const [first, last] = ['shrink-[9999]', 'shrink'];
const fits: Readonly<Record<RowFit, { readonly title: string; readonly value: string }>> = {
  cutValue: { title: `${CUT} ${last}`, value: `${CUT} small:whitespace-normal ${first}` },
  wholeTitle: { title: 'flex-1 text-pretty', value: `${CUT} small:whitespace-normal ${first}` },
  wholeValue: { title: `${CUT} ${last}`, value: 'min-w-0 wrap-anywhere whitespace-pre-wrap' },
};

export function Row({
  title,
  tone = 'plain',
  mono = false,
  value,
  end,
  endTone = 'mute',
  glyph,
  depth = 0,
  isCurrent = false,
  isOn = false,
  fit = 'cutValue',
  hint,
  onPress,
}: {
  readonly title: string;
  readonly tone?: RowTone;
  /** The title is code: a variable, a function. */
  readonly mono?: boolean;
  readonly value?: string | undefined;
  /** A word or a time at the row's end: short, since it is cut past half the row. */
  readonly end?: string | undefined;
  readonly endTone?: RowTone;
  /** The row said whole, with what it has no room for: shown where the pointer rests on it. */
  readonly hint?: string | undefined;
  readonly glyph?: ReactNode;
  /** How deep it is in its tree. */
  readonly depth?: number;
  /** Where the program, or a replay, stands: an arrow before it. */
  readonly isCurrent?: boolean;
  /** Selected. */
  readonly isOn?: boolean;
  /**
   * Which gives where both do not fit: a variable's value is cut (the default), a sentence for
   * a title shown whole, a value opened shown whole.
   */
  readonly fit?: RowFit;
  readonly onPress?: (() => void) | undefined;
}): ReactNode {
  const indent = 14;
  const shape = `grid min-h-7 w-full grid-cols-[18px_minmax(0,1fr)_fit-content(50%)] items-center gap-1 border-0 py-[3px] pr-3 pl-1.5 text-left text-[13px] text-text small:min-h-11 ${isOn ? 'bg-ice-t' : 'bg-transparent'}`;
  const body = (
    <>
      <span aria-hidden="true">
        {isCurrent ? (
          <i className="ml-[5px] block size-0 border-[5px] border-transparent border-l-8 border-l-ice" />
        ) : null}
      </span>
      <span
        className="flex min-w-0 items-center gap-2"
        style={{ paddingLeft: depth * indent }}
        title={hint ?? [title, value].filter((words) => words !== undefined).join(' ')}
      >
        {glyph}
        <span
          className={`${fits[fit].title} ${mono ? 'font-mono text-[12.5px]' : ''} ${tones[tone]}`}
        >
          {title}
        </span>
        {value === undefined ? null : (
          <span
            className={`${fits[fit].value} ${mono ? 'font-mono text-[12.5px] text-text' : 'text-mute'}`}
          >
            {value}
          </span>
        )}
      </span>
      <span className={`truncate text-[12.5px] ${tones[endTone]}`} title={hint ?? end}>
        {end}
      </span>
    </>
  );
  return onPress === undefined ? (
    <div className={shape}>{body}</div>
  ) : (
    <Button
      aria-current={isOn}
      className={`${shape} cursor-pointer hover:bg-card`}
      onPress={onPress}
    >
      {body}
    </Button>
  );
}

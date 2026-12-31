/**
 * A dense row of a tree or of a list of names and values (the canvas's debugger rows): a mark of
 * where things stand, a name, a value that may be cut short, and a word at its end. A row that
 * leads somewhere is a button.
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
export type RowFit = 'cutValue' | 'cutTitle' | 'wholeTitle' | 'wholeValue';

// Of two cut to one line, the one cut first takes all of the shortage before the other gives
// any, so neither ever runs under the row's end.
const CUT = 'min-w-0 truncate';
// As narrow as a name cut first gets: a short word (`timer`) is whole, a long one still begins.
const CUT_NAME = 'min-w-[6ch] truncate';
const [first, last] = ['shrink-[9999]', 'shrink'];
const fits: Readonly<Record<RowFit, { readonly title: string; readonly value: string }>> = {
  cutValue: { title: `${CUT} ${last}`, value: `${CUT} small:whitespace-normal ${first}` },
  // Its value goes on to a second line rather than lose its end, by the row's own width: a panel
  // is narrow in a wide frame too.
  cutTitle: { title: `${CUT_NAME} ${first}`, value: `min-w-0 text-pretty ${last}` },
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
  onPress,
}: {
  readonly title: string;
  readonly tone?: RowTone;
  /** The title is code: a variable, a function. */
  readonly mono?: boolean;
  readonly value?: string | undefined;
  readonly end?: string | undefined;
  readonly endTone?: RowTone;
  readonly glyph?: ReactNode;
  /** How deep it is in its tree. */
  readonly depth?: number;
  /** Where the program, or a replay, stands: an arrow before it. */
  readonly isCurrent?: boolean;
  /** Selected. */
  readonly isOn?: boolean;
  /**
   * Which gives where both do not fit: a variable's value is cut (the default), a wait's long
   * name before its short `since`, a sentence for a title shown whole, a value opened shown whole.
   */
  readonly fit?: RowFit;
  readonly onPress?: (() => void) | undefined;
}): ReactNode {
  const indent = 14;
  const shape = `grid min-h-7 w-full grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-1 border-0 py-[3px] pr-3 pl-1.5 text-left text-[13px] text-text small:min-h-11 ${isOn ? 'bg-ice-t' : 'bg-transparent'}`;
  const body = (
    <>
      <span aria-hidden="true">
        {isCurrent ? (
          <i className="ml-[5px] block size-0 border-[5px] border-transparent border-l-8 border-l-ice" />
        ) : null}
      </span>
      <span className="flex min-w-0 items-center gap-2" style={{ paddingLeft: depth * indent }}>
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
      <span className={`whitespace-nowrap text-[12.5px] ${tones[endTone]}`}>{end}</span>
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

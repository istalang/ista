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
 * How a part of a row gives way where the row is too narrow: the one cut first takes all of the
 * shortage before the other gives any, so neither ever runs under the row's end.
 */
const cutFirst = (isFirst: boolean): string => (isFirst ? 'shrink-[9999]' : 'shrink');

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
  wraps = false,
  valueWraps = false,
  titleCuts = false,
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
  /** A sentence, shown whole. */
  readonly wraps?: boolean;
  /** The value is shown whole, on as many lines as it takes, where it is cut to one otherwise. */
  readonly valueWraps?: boolean;
  /**
   * Where both do not fit, the title is cut and the value kept whole (a wait's long name before
   * its short `since`), where the value is the one cut otherwise (a variable's).
   */
  readonly titleCuts?: boolean;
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
          className={`${wraps ? 'flex-1 text-pretty' : `min-w-0 truncate ${cutFirst(titleCuts)}`} ${mono ? 'font-mono text-[12.5px]' : ''} ${tones[tone]}`}
        >
          {title}
        </span>
        {value === undefined ? null : (
          <span
            className={`min-w-0 ${valueWraps ? 'wrap-anywhere whitespace-pre-wrap' : `truncate small:whitespace-normal ${cutFirst(!titleCuts)}`} ${mono ? 'font-mono text-[12.5px] text-text' : 'text-mute'}`}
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

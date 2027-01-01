/**
 * One of the run's controls: an icon, and what it does said the same to the eye, as its tooltip,
 * and to a reader, with the key that presses it from anywhere on the page
 * (kit/blocks/buttons/tipped-button.tsx). The key is bound by whoever owns what it does (run-actions.ts):
 * a control may be drawn twice.
 *
 * The icons are those of the drawing the human approved (playground/README.md, Page rules): in
 * outline for a step, its dot the line stood on, filled for what the run does.
 */

import type { ReactNode } from 'react';
import { TippedButton } from '../../../kit/blocks/buttons/tipped-button.tsx';

const icons = {
  play: { outline: '', fill: 'M6 3.5v13l10-6.5z' },
  pause: { outline: '', fill: 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z' },
  back: {
    outline: 'M16 9.5a6 6 0 0 0-11.2-2M4.2 3.6v4.2h4.2',
    fill: 'M8.1 14.6a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
  },
  // Step into's turned over, as the step back is the step over's turned round: the line stood
  // on is above, come to from below. Step out's has it below.
  backInto: {
    outline: 'M10 17.2v-8M6.6 12.4 10 9l3.4 3.4',
    fill: 'M8.1 4.6a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
  },
  over: {
    outline: 'M4 9.5a6 6 0 0 1 11.2-2M15.8 3.6v4.2h-4.2',
    fill: 'M8.1 14.6a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
  },
  into: {
    outline: 'M10 2.8v8M6.6 7.6 10 11l3.4-3.4',
    fill: 'M8.1 15.4a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
  },
  out: {
    outline: 'M10 11.2v-8M6.6 6.2 10 2.8l3.4 3.4',
    fill: 'M8.1 15.4a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
  },
  end: { outline: '', fill: 'M14 4h2v12h-2zM4 4v12l9-6z' },
  clock: {
    outline: 'M10 3.2a6.8 6.8 0 1 0 0 13.6a6.8 6.8 0 1 0 0-13.6M10 6.2V10l2.6 1.8',
    fill: '',
  },
} as const;

/** How a control is drawn: the one that plays, one that says words, or an icon alone. */
const looks = {
  main: 'justify-center bg-ice text-on',
  worded: 'gap-[7px] pr-2.5 pl-1.5 bg-raise text-ink hover:bg-hover',
  plain: 'justify-center bg-transparent text-ink hover:bg-hover',
} as const;

/** How large, by where it stands: in a bar of the page, or in a panel's head. */
const sizes = {
  bar: { box: 'h-8 rounded-lg small:h-11', square: 'w-8 small:w-11', icon: 20 },
  head: { box: 'h-[26px] rounded-md small:h-11', square: 'w-[26px] small:w-11', icon: 16 },
} as const;

export type ControlSize = keyof typeof sizes;

/** One that opens a choice: wider, for the mark that says so beside its icon. */
const OPENS = 'w-[46px] gap-[3px] small:w-14';
const DOWN = '▾';
/** How it is drawn while what it opens is open. */
const OPEN = 'justify-center bg-hover text-ink';

export interface ControlProps {
  readonly title: string;
  /** What it does, in a line, where its title leaves anything to say. */
  readonly about?: string;
  /** The key that presses it: `F10`, `Shift+F10`. */
  readonly keys?: string;
  readonly icon: keyof typeof icons;
  readonly look?: 'main' | 'plain';
  readonly size?: ControlSize;
  /** What is written beside the icon, where it says more than the icon does. */
  readonly words?: string;
  /** Whether what it opens is open, for one that opens a choice of things to do. */
  readonly isExpanded?: boolean;
  readonly isDisabled: boolean;
  readonly onPress: () => void;
}

/** A control's icon by itself, `side` px square: beside the words of what the control opens. */
export function ControlIcon({
  icon,
  side,
}: {
  readonly icon: keyof typeof icons;
  readonly side: number;
}): ReactNode {
  const { outline, fill } = icons[icon];
  return (
    <svg aria-hidden="true" className="flex-none" height={side} viewBox="0 0 20 20" width={side}>
      <path
        d={outline}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path d={fill} fill="currentColor" />
    </svg>
  );
}

export function Control({
  title,
  about,
  keys,
  icon,
  look = 'plain',
  size = 'bar',
  words,
  isExpanded,
  isDisabled,
  onPress,
}: ControlProps): ReactNode {
  const { box, square, icon: side } = sizes[size];
  const drawn = words === undefined ? look : 'worded';
  const width = isExpanded === undefined ? square : OPENS;
  return (
    <TippedButton
      className={`flex flex-none cursor-pointer items-center border-0 text-[13px] disabled:cursor-default disabled:bg-transparent disabled:text-line3 ${box} ${drawn === 'worded' ? '' : width} ${isExpanded === true ? OPEN : looks[drawn]}`}
      isDisabled={isDisabled}
      {...(isExpanded === undefined ? {} : { isExpanded })}
      onPress={onPress}
      said={about === undefined ? title : `${title}: ${about}`}
      {...(keys === undefined ? {} : { keys })}
    >
      <ControlIcon icon={icon} side={side} />
      {isExpanded === undefined ? null : (
        <span aria-hidden="true" className="text-[10px]">
          {DOWN}
        </span>
      )}
      {words === undefined ? null : (
        <span className="max-w-[190px] truncate small:max-w-[110px]">{words}</span>
      )}
    </TippedButton>
  );
}

/**
 * One of the run's controls: an icon, and what it does said the same to the eye, as its tooltip,
 * and to a reader, with the key that presses it from anywhere on the page. The key is said here
 * and bound by whoever owns what it does (run-actions.ts): a control may be drawn twice.
 *
 * The icons are the drawing's the human approved (docs/work/playground/plan.md, Stepping): in
 * outline for a step, its dot the line stood on, filled for what the run does.
 */

import type { ReactNode } from 'react';
import { Button, Tooltip, TooltipTrigger } from 'react-aria-components';
import { useFramePortal } from '../../page/frame-portal.ts';
import { keyWords } from '../../page/page-key.ts';

const icons = {
  play: { outline: '', fill: 'M6 3.5v13l10-6.5z' },
  pause: { outline: '', fill: 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z' },
  back: {
    outline: 'M16 9.5a6 6 0 0 0-11.2-2M4.2 3.6v4.2h4.2',
    fill: 'M8.1 14.6a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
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
  context: {
    outline: 'M3 5.5h5.5v9H15m-2.6-2.9 3 2.9-3 2.9',
    fill: 'M1.7 5.5a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
  },
  end: { outline: '', fill: 'M14 4h2v12h-2zM4 4v12l9-6z' },
  stop: { outline: '', fill: 'M5 5h10v10H5z' },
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
  readonly isDisabled: boolean;
  readonly onPress: () => void;
}

export function Control({
  title,
  about,
  keys,
  icon,
  look = 'plain',
  size = 'bar',
  words,
  isDisabled,
  onPress,
}: ControlProps): ReactNode {
  const { outline, fill } = icons[icon];
  const said = about === undefined ? title : `${title}: ${about}`;
  const { placed, portal } = useFramePortal();
  const { box, square, icon: side } = sizes[size];
  const drawn = words === undefined ? look : 'worded';
  return (
    <TooltipTrigger delay={500}>
      <Button
        aria-label={said}
        className={`flex flex-none cursor-pointer items-center border-0 text-[13px] disabled:cursor-default disabled:bg-transparent disabled:text-line3 ${box} ${drawn === 'worded' ? '' : square} ${looks[drawn]}`}
        isDisabled={isDisabled}
        onPress={onPress}
        ref={placed}
        {...(keys === undefined ? {} : { 'aria-keyshortcuts': keys })}
      >
        <svg
          aria-hidden="true"
          className="flex-none"
          height={side}
          viewBox="0 0 20 20"
          width={side}
        >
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
        {words === undefined ? null : (
          <span className="max-w-[190px] truncate small:max-w-[110px]">{words}</span>
        )}
      </Button>
      <Tooltip
        className="max-w-[280px] rounded-md border border-line2 bg-raise px-2.5 py-1.5 text-[12.5px] text-text"
        offset={6}
        {...portal}
      >
        {said}
        {keys === undefined ? null : (
          <span className="ml-2 font-mono text-mute">{keyWords(keys)}</span>
        )}
      </Tooltip>
    </TooltipTrigger>
  );
}

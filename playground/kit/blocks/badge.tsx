/**
 * The page's small marks (the canvas, Blocks: badges): a badge saying who answered or how
 * something stands, a pill for the state of the whole, and the glyph of a context's state.
 *
 * A tone is named for what it says, never for its colour, and the same in every block: `wait`
 * for what waits or is being made, `you` for what is the person's to do or did, `fail` for an
 * error, `done`, `off` and `mute` for what is over or beside the point.
 *
 * Shape says it first and colour repeats it, so none reads by colour alone: a person's answer is
 * filled, a stand-in's dashed, a real service's outlined green.
 */

import type { ReactNode } from 'react';

export type BadgeTone =
  | 'plain'
  | 'you'
  | 'standIn'
  | 'real'
  | 'wait'
  | 'held'
  | 'done'
  | 'fail'
  | 'off';

const badgeTones: Readonly<Record<BadgeTone, string>> = {
  plain: 'border-line2 text-text',
  you: 'border-amber bg-amber font-medium text-on',
  standIn: 'border-dashed border-line3 text-text',
  real: 'border-ok bg-ok-t text-ok',
  wait: 'border-ice-l bg-ice-t text-ice',
  held: 'border-amber-l bg-amber-t text-amber',
  done: 'border-transparent bg-ok-t text-ok',
  fail: 'border-err-l bg-err-t text-err',
  off: 'border-line2 text-mute',
};

export function Badge({
  tone = 'plain',
  children,
}: {
  readonly tone?: BadgeTone;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-md border px-2 py-[3px] text-xs leading-[1.2] ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

export type PillTone = 'plain' | 'wait' | 'you' | 'fail' | 'replay';

const pillTones: Readonly<Record<PillTone, string>> = {
  plain: 'border-line2 bg-raise text-ink',
  wait: 'border-ice-l bg-ice-t text-ice',
  you: 'border-amber bg-amber text-on',
  fail: 'border-err-l bg-err-t text-err',
  replay: 'border-ink bg-ink text-bg',
};

/** The state of the whole, said once: a status the page announces. */
export function Pill({
  tone = 'plain',
  small = false,
  children,
}: {
  readonly tone?: PillTone;
  readonly small?: boolean;
  readonly children: ReactNode;
}): ReactNode {
  const size = small ? 'px-2.5 py-0.5 text-[12.5px]' : 'px-3.5 py-[5px] text-[13.5px]';
  return (
    <span
      className={`flex-none rounded-full border font-medium ${size} ${pillTones[tone]}`}
      role="status"
    >
      {children}
    </span>
  );
}

/** How a context or a start stands, and a wait under one. */
export type GlyphState = 'running' | 'waiting' | 'returned' | 'failed' | 'ended' | 'wait';

const glyphs: Readonly<Record<GlyphState, string>> = {
  running: 'rounded-full border-2 border-ice bg-ice',
  waiting: 'rounded-full border-2 border-ice',
  returned: 'rounded-full border-2 border-ok bg-ok',
  failed: 'rounded-xs border-2 border-err bg-err',
  ended: 'rounded-xs border-2 border-line3 bg-line3',
  wait: 'rounded-xs border-[1.5px] border-dashed border-ice',
};

/** The mark of `state`; `square` for what is not saved (a start), which no state rounds. */
export function Glyph({
  state,
  square = false,
}: {
  readonly state: GlyphState;
  readonly square?: boolean;
}): ReactNode {
  return (
    <span
      aria-hidden="true"
      className={`size-2.5 flex-none ${glyphs[state]} ${square ? 'rounded-xs!' : ''}`}
    />
  );
}

/** The marks drawn in a box: ticked, and ticked for a part of what it switches. */
const ticks = { all: 'M3.5 8.5l3 3 6-7', part: 'M4 8h8' } as const;

/**
 * A box ticked or not, beside the words of what it switches; `part` where it switches several
 * things and only some are on.
 */
export function Tick({ on }: { readonly on: boolean | 'part' }): ReactNode {
  return (
    <span
      aria-hidden="true"
      className={`grid size-[15px] flex-none place-items-center rounded-sm border-[1.5px] text-on ${on === false ? 'border-line3' : 'border-ice bg-ice'}`}
    >
      {on === false ? null : (
        <svg
          aria-hidden="true"
          fill="none"
          height="11"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.2"
          viewBox="0 0 16 16"
          width="11"
        >
          <path d={ticks[on === true ? 'all' : 'part']} />
        </svg>
      )}
    </span>
  );
}

/**
 * What a panel is laid out of (the canvas, Blocks): its head, a column of blocks, a heading, a
 * paragraph, a card, a row of actions, and the two boxes that say why there is nothing to show:
 * an empty one and a failed one.
 */

import { type ReactNode, useContext } from 'react';
import { PanelStands } from '../place/place-given.ts';
import { Badge } from './badge.tsx';

const MOVED = 'Lines may have moved';

/** Blocks one under another, set in from the edges of what holds them. */
const BLOCKS = 'flex flex-col gap-3.5 p-3.5 *:min-w-0';

/**
 * A panel as every one is laid out: its head, and under it, in a box that scrolls by itself so
 * the head stays in sight, its blocks, or its sections (fold/fold.tsx) at the box's whole width.
 */
export function Panel({
  children,
  buttons,
  of = 'blocks',
  ...head
}: Omit<Parameters<typeof PanelHead>[0], 'children'> & {
  /** Its own buttons, at the head's end. */
  readonly buttons?: ReactNode;
  /** What it is made of: blocks set in from its edges, or sections that reach them. */
  readonly of?: 'blocks' | 'sections';
  readonly children: ReactNode;
}): ReactNode {
  return (
    <>
      <PanelHead {...head}>{buttons}</PanelHead>
      <div className="min-h-0 flex-1 overflow-auto">
        <div className={of === 'blocks' ? BLOCKS : undefined}>{children}</div>
      </div>
    </>
  );
}

/** Words between a panel's sections, set in as a section's rows are. */
export function Aside({ children }: { readonly children: ReactNode }): ReactNode {
  return <div className="flex flex-col gap-2 px-3 py-2.5">{children}</div>;
}

/**
 * A panel's head: its name, how it stands when that is not as usual, and its own buttons. Where
 * the page already says the name over it (a section's head, a tab), the name is left out, and
 * with nothing else to say the head is.
 */
export function PanelHead({
  title,
  moved = false,
  ended,
  children,
}: {
  readonly title: string;
  /** Its lines are of a build older than the code: they may have moved. */
  readonly moved?: boolean;
  /** How the run it shows ended, once it has. */
  readonly ended?: string | undefined;
  /** Its buttons, at the head's end. */
  readonly children?: ReactNode;
}): ReactNode {
  const stands = useContext(PanelStands);
  const isNamed = stands !== undefined && stands !== 'side';
  if (isNamed && !moved && ended === undefined && children === undefined) {
    return null;
  }
  return (
    <div className="flex min-h-9 flex-none items-center justify-end gap-2.5 border-line border-b pr-1.5 pl-3.5">
      {isNamed ? null : (
        <h2 className="m-0 min-w-0 flex-1 truncate font-medium text-[12px] text-mute uppercase tracking-[0.04em]">
          {title}
        </h2>
      )}
      {moved ? <span className="text-[13px] text-mute">{MOVED}</span> : null}
      {ended === undefined ? null : <Badge tone="off">{ended}</Badge>}
      {children === undefined ? null : <div className="flex items-center gap-0.5">{children}</div>}
    </div>
  );
}

/** A panel's blocks, one under another. */
export function Blocks({ children }: { readonly children: ReactNode }): ReactNode {
  return <div className={BLOCKS}>{children}</div>;
}

export function Heading({
  children,
  badge,
}: {
  readonly children: ReactNode;
  readonly badge?: ReactNode;
}): ReactNode {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h4 className="m-0 font-semibold text-[13.5px] text-ink">{children}</h4>
      {badge}
    </div>
  );
}

export function Text({
  children,
  muted = false,
}: {
  readonly children: ReactNode;
  readonly muted?: boolean;
}): ReactNode {
  return (
    <p
      className={`m-0 max-w-[62ch] text-pretty text-[13.5px] ${muted ? 'text-mute' : 'text-text'}`}
    >
      {children}
    </p>
  );
}

/** A bordered box of rows or of a form; `you` where it is the person's to fill in for the outside. */
export function Card({
  children,
  you = false,
}: {
  readonly children: ReactNode;
  readonly you?: boolean;
}): ReactNode {
  return (
    <div
      className={`overflow-hidden rounded-[10px] border bg-card ${you ? 'border-amber-l' : 'border-line2'}`}
    >
      {children}
    </div>
  );
}

export function Actions({
  children,
  note,
  at = 'start',
}: {
  readonly children: ReactNode;
  readonly note?: string | undefined;
  /** `end` where they close what they stand in (a dialog): the first at the far end, the rest before it. */
  readonly at?: 'start' | 'end';
}): ReactNode {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${at === 'end' ? 'flex-row-reverse' : ''}`}>
      {note === undefined ? null : <span className="text-[13px] text-mute">{note}</span>}
      {children}
    </div>
  );
}

/** Nothing to show, and why: never a blank panel. */
export function Empty({
  title,
  why,
  children,
}: {
  readonly title: string;
  readonly why: string;
  /** What to do about it, where something can be done. */
  readonly children?: ReactNode;
}): ReactNode {
  return (
    <div className="flex flex-col items-start gap-2 rounded-[10px] border border-line2 border-dashed px-[18px] py-5">
      <h4 className="m-0 font-semibold text-[15px] text-ink">{title}</h4>
      <Text muted={true}>{why}</Text>
      {children}
    </div>
  );
}

/** Something failed: what, its own message as it was thrown, what that means, and what to do. */
export function ErrorBox({
  title,
  message,
  why,
  children,
}: {
  readonly title: string;
  readonly message: string;
  readonly why?: string;
  readonly children?: ReactNode;
}): ReactNode {
  return (
    <div
      className="flex flex-col gap-2 rounded-[10px] border border-err-l bg-err-t p-[13px]"
      role="alert"
    >
      <h4 className="m-0 font-semibold text-[13.5px] text-ink">{title}</h4>
      <div className="wrap-anywhere whitespace-pre-wrap font-mono text-[12.5px] text-ink">
        {message}
      </div>
      {why === undefined ? null : <Text>{why}</Text>}
      {children === undefined ? null : <Actions>{children}</Actions>}
    </div>
  );
}

/**
 * What a panel is laid out of (the canvas, Blocks): its head, a column of blocks, a heading, a
 * paragraph, a card, a row of actions, and the two boxes that say why there is nothing to show:
 * an empty one and a failed one.
 */

import type { ReactNode } from 'react';
import { Badge } from './badge.tsx';

const MOVED = 'Lines may have moved';

/**
 * A panel as every one is laid out: its head, and its blocks under it in a box that scrolls by
 * itself, so the head stays in sight.
 */
export function Panel({
  children,
  ...head
}: Parameters<typeof PanelHead>[0] & { readonly children: ReactNode }): ReactNode {
  return (
    <>
      <PanelHead {...head} />
      <div className="min-h-0 flex-1 overflow-auto">
        <Blocks>{children}</Blocks>
      </div>
    </>
  );
}

/** A panel's name, what it is and whose, and how it stands when that is not as usual. */
export function PanelHead({
  title,
  about,
  moved = false,
  ended,
}: {
  readonly title: string;
  readonly about: string;
  /** Its lines are of a build older than the code: they may have moved. */
  readonly moved?: boolean;
  /** How the run it shows ended, once it has. */
  readonly ended?: string | undefined;
}): ReactNode {
  return (
    <div className="flex items-start gap-2.5 border-line border-b px-3.5 pt-3 pb-2.5">
      <div className="min-w-0 flex-1">
        <h3 className="m-0 font-semibold text-[15px] text-ink">{title}</h3>
        <p className="mt-0.5 mb-0 text-pretty text-[13px] text-mute">{about}</p>
      </div>
      {moved ? <span className="text-[13px] text-mute">{MOVED}</span> : null}
      {ended === undefined ? null : <Badge tone="off">{ended}</Badge>}
    </div>
  );
}

/** A panel's blocks, one under another. */
export function Blocks({ children }: { readonly children: ReactNode }): ReactNode {
  return <div className="flex flex-col gap-3.5 p-3.5 *:min-w-0">{children}</div>;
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
}: {
  readonly children: ReactNode;
  readonly note?: string | undefined;
}): ReactNode {
  return (
    <div className="flex flex-wrap items-center gap-2">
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

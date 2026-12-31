/**
 * An external call as an item of a list (the canvas, PanelCalls): its number, where it was made
 * and what ran it, marked where the panel was opened at it. What it says of the call (its title,
 * its code, who answered) is its panel's.
 *
 * One block for every list of calls, a plug-in's too (a database's statements are its calls): a
 * call leads to its line and its context the same way wherever it is listed, and a panel opened
 * at a call finds it marked.
 */

import type { EventOf, PageSession } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { CallLink, type Linked, RanLink } from '../links.tsx';
import { Item } from './list.tsx';

type Shown = Pick<
  Parameters<typeof Item>[0],
  'badge' | 'sub' | 'code' | 'problem' | 'actions' | 'children'
>;

export function CallItem({
  session,
  call,
  title,
  ...shown
}: Shown & {
  readonly session: Linked & Pick<PageSession, 'item'>;
  readonly call: EventOf<'call'>;
  /** What was called, as the panel names it: the function, a statement. */
  readonly title: string;
}): ReactNode {
  return (
    <Item
      {...shown}
      links={
        <>
          <CallLink call={call} session={session} />
          <RanLink ran={call.by} session={session} />
        </>
      }
      mono={true}
      number={String(call.call)}
      on={session.item === call.call}
      title={title}
    />
  );
}

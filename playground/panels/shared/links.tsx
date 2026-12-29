/**
 * Where a row leads (the canvas, Blocks: list): its source line and what ran it, and the line
 * under a panel's rows saying how many more the selection leaves out.
 */

import type { EventOf, RanBy } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button, LinkButton } from '../../kit/blocks/button.tsx';
import { Actions } from '../../kit/blocks/layout.tsx';
import { ranWords } from '../../kit/words/names.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { mayHaveMoved, siteWords } from './sites.ts';

type Site = NonNullable<EventOf<'save'>['site']>;

/** A source line, going to it in the page. */
export function SiteLink({
  session,
  site,
}: {
  readonly session: BaseSession;
  readonly site: Site | undefined;
}): ReactNode {
  if (site === undefined) {
    return null;
  }
  return (
    <LinkButton old={mayHaveMoved(session.viewed)} onPress={() => session.openSource(site)}>
      {siteWords(site, session.viewed.build?.taken)}
    </LinkButton>
  );
}

/** What ran something, selecting it. */
export function RanLink({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  return (
    <LinkButton onPress={() => session.select(ran)}>{ranWords(ran, session.viewed)}</LinkButton>
  );
}

const EVERYTHING = 'Show everything';

/** How many more the selection leaves out, with the way to see them; nothing where none. */
export function Elsewhere({
  session,
  count,
  what,
}: {
  readonly session: BaseSession;
  readonly count: number;
  /** What they are, as the note counts them: `calls`, `lines`. */
  readonly what: string;
}): ReactNode {
  if (count === 0) {
    return null;
  }
  return (
    <Actions note={`${count} more ${what} in other contexts`}>
      <Button onPress={() => session.select(undefined)} tone="ghost">
        {EVERYTHING}
      </Button>
    </Actions>
  );
}

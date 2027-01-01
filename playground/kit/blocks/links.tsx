/**
 * Where a row leads (the canvas, Blocks: list): its source line and what ran it, and the line
 * under a panel's rows saying how many more the selection leaves out.
 *
 * Over what a plug-in's session and the frame's own both hold (`Linked`), so a plug-in's rows lead
 * and count in the words of the built-in ones. Each link takes the part of it that it reads.
 */

import type { EventOf, RanBy, Site, Viewed } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { type Ran, ranWords } from '../words/names.ts';
import { mayHaveMoved, siteWords } from '../words/sites.ts';
import { Button, LinkButton } from './buttons/button.tsx';
import { Actions } from './layout.tsx';

/** What a row's links read and do: who ran things, the builds whose lines they name, and the two ways out. */
export interface Linked extends Ran, Pick<Viewed, 'build'> {
  readonly select: (selection: RanBy | undefined) => void;
  readonly openSource: (location: Site) => void;
}

/** A source line, going to it in the page. */
export function SiteLink({
  session,
  site,
}: {
  readonly session: Pick<Linked, 'build' | 'openSource'>;
  readonly site: Site | undefined;
}): ReactNode {
  if (site === undefined) {
    return null;
  }
  return (
    <LinkButton old={mayHaveMoved(session)} onPress={() => session.openSource(site)}>
      {siteWords(site, session.build?.taken)}
    </LinkButton>
  );
}

/**
 * Where a call was made: its author's own line that led to it, since every statement a library
 * runs is made at one line of the library's; the line that really made it where none of theirs did.
 */
export function CallLink({
  session,
  call,
}: {
  readonly session: Pick<Linked, 'build' | 'openSource'>;
  readonly call: Pick<EventOf<'call'>, 'site' | 'authorSite'>;
}): ReactNode {
  return <SiteLink session={session} site={call.authorSite ?? call.site} />;
}

/** What ran something, selecting it. */
export function RanLink({
  session,
  ran,
}: {
  readonly session: Pick<Linked, 'starts' | 'contexts' | 'select'>;
  readonly ran: RanBy;
}): ReactNode {
  return <LinkButton onPress={() => session.select(ran)}>{ranWords(ran, session)}</LinkButton>;
}

const EVERYTHING = 'Show everything';

/** How many more the selection leaves out, with the way to see them; nothing where none. */
export function Elsewhere({
  session,
  count,
  what,
}: {
  readonly session: Pick<Linked, 'select'>;
  readonly count: number;
  /** What they are, as the note counts them: `things(count, 'call')`, `to answer`. */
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

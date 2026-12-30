/**
 * Where a row leads (the canvas, Blocks: list): its source line and what ran it, and the line
 * under a panel's rows saying how many more the selection leaves out.
 *
 * Over what a plug-in's session and the frame's own both hold (`Linked`), so a plug-in's rows lead
 * and count in the words of the built-in ones. Each link takes the part of it that it reads.
 */

import type { RanBy, Site, Viewed } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { type Ran, ranWords } from '../words/names.ts';
import { mayHaveMoved, siteWords } from '../words/sites.ts';
import { Button, LinkButton } from './button.tsx';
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

/** The `s` a thing counted takes when there are several (foundation/text/counted.ts: no other plural). */
const plural = /s$/u;

/** How many more the selection leaves out, with the way to see them; nothing where none. */
export function Elsewhere({
  session,
  count,
  what,
}: {
  readonly session: Pick<Linked, 'select'>;
  readonly count: number;
  /** What they are, as the note counts several: `calls`, `lines`, `to answer`. One drops its `s`. */
  readonly what: string;
}): ReactNode {
  if (count === 0) {
    return null;
  }
  return (
    <Actions
      note={`${count} more ${count === 1 ? what.replace(plural, '') : what} in other contexts`}
    >
      <Button onPress={() => session.select(undefined)} tone="ghost">
        {EVERYTHING}
      </Button>
    </Actions>
  );
}

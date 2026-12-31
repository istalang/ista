/**
 * A panel's list as the selection splits it (docs/arch/playground-plugins.md): what it covers
 * drawn by the panel, why there is nothing where it covers none, and under it how many it leaves
 * out, with the way to see them.
 *
 * One block for the frame's own panels and a plug-in's, over the list `scoped` gives, which the
 * panel's tab counts with `reportOf`: a panel so never draws what its tab did not count, and says
 * what is left out in the same words as every other.
 */

import type { Scoped } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Empty } from '../layout.tsx';
import { Elsewhere, type Linked } from '../links.tsx';

export function ScopedList<Item>({
  session,
  list: { inside, elsewhere },
  empty,
  left,
  children,
  below,
}: {
  readonly session: Pick<Linked, 'select'>;
  /** The panel's items as `scoped` split them. */
  readonly list: Scoped<Item>;
  /** What to say where the selection covers none. */
  readonly empty: { readonly title: string; readonly why: string };
  /** What those left out are, as the note counts them: `things(count, 'call')`, `to answer`. */
  readonly left: (count: number) => string;
  /** Draws what the selection covers, where it covers any. */
  readonly children: (inside: readonly Item[]) => ReactNode;
  /** What stands under the list whether it is empty or not, above the note of what is left out. */
  readonly below?: ReactNode;
}): ReactNode {
  return (
    <>
      {inside.length === 0 ? <Empty title={empty.title} why={empty.why} /> : children(inside)}
      {below}
      <Elsewhere count={elsewhere} session={session} what={left(elsewhere)} />
    </>
  );
}

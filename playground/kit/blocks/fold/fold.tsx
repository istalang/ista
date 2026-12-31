/**
 * A section that folds (docs/work/playground/design-next.md, Sections): the whole width of where
 * it stands, its head a button saying whether it is open, its body drawn only while it is. One
 * look for every panel's sections and the frame's, with no box around any.
 *
 * - **`Fold` keeps nothing:** whether it is open is its owner's, where the owner has a rule for
 *   it (the frame unfolds a section a panel asked for).
 * - **`Section` is a fold the page keeps** (kit/page-state.ts), by a name: what a person folded
 *   stays folded while the panel is unmounted, which state inside the component could not do.
 * - **A section the page is led into is unfolded,** whatever was chosen before (`led`): a link to
 *   one of its rows never leads to a folded head. The frame does the same for its own sections.
 * - **Where a section's body begins is said once** (inset.ts): `Inset` here, a `List`'s rows.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { useChosenUntil } from '../../page-state.ts';
import { INSET } from './inset.ts';

interface Head {
  readonly title: string;
  /** The title is code, and this stands beside it as code: a function, then its parameters. */
  readonly detail?: string;
  /** What it holds, counted, at the head's end. */
  readonly count?: ReactNode;
}

export function Fold({
  title,
  detail,
  count,
  isOpen,
  onToggle,
  children,
}: Head & {
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <section className="border-line border-t first:border-t-0">
      <Button
        aria-expanded={isOpen}
        className="flex min-h-8 w-full min-w-0 cursor-pointer items-center gap-2 border-0 bg-raise px-3 text-left font-medium text-[13px] text-ink small:min-h-11"
        onPress={onToggle}
      >
        <span aria-hidden="true" className="w-3 flex-none text-mute">
          {isOpen ? '▾' : '▸'}
        </span>
        {detail === undefined ? (
          <span className="min-w-0 truncate">{title}</span>
        ) : (
          <span className="flex min-w-0 font-mono font-normal text-[12.5px]">
            <span className="flex-none">{title}</span>
            <span className="truncate text-mute">{detail}</span>
          </span>
        )}
        {count === undefined ? null : (
          <span className="ml-auto flex-none font-normal text-[12.5px] text-mute">{count}</span>
        )}
      </Button>
      {isOpen ? children : null}
    </section>
  );
}

/** A fold whose folding the page keeps, under `name`: one of the page's own state's keys. */
export function Section({
  name,
  startsFolded = false,
  led,
  children,
  ...head
}: Head & {
  readonly name: string;
  /** Folded until a person opens it: one of several, where one alone is wanted at once. */
  readonly startsFolded?: boolean;
  /**
   * What last led the page into this section, by its identity (a panel opened at one of its
   * rows); undefined while nothing has. It is unfolded then, until a person folds it again.
   */
  readonly led?: unknown;
  readonly children: ReactNode;
}): ReactNode {
  const [chosen, choose] = useChosenUntil<boolean>(`folded:${name}`, led);
  const isFolded = chosen ?? (led === undefined && startsFolded);
  return (
    <Fold {...head} isOpen={!isFolded} onToggle={() => choose(!isFolded)}>
      {children}
    </Fold>
  );
}

/** A section's body that is no list of rows: a form, set in under the head's title. */
export function Inset({ children }: { readonly children: ReactNode }): ReactNode {
  return <div className={`pt-2.5 pb-3 ${INSET}`}>{children}</div>;
}

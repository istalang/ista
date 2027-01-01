/**
 * A part of the page a person may resize (sizes.ts): as wide, or as high, as they made
 * it, else as the page's own classes have it, and never past its limits, which are of the page's
 * own box: a playground may be a part of a page. Its edge (edge.tsx) reads what it
 * measures off it.
 */

import type { CSSProperties, ReactNode, Ref } from 'react';
import { limits, type Part, useDivision } from './sizes.ts';

/** A whole side of the page, in the units of its box (`cqw`, `cqh`). */
const whole = 100;

const across = (part: Part, size: number | undefined): CSSProperties => ({
  minWidth: limits[part].least,
  maxWidth: `${limits[part].most * whole}cqw`,
  ...(size === undefined ? {} : { width: size }),
});

const along = (part: Part, size: number | undefined): CSSProperties => ({
  minHeight: limits[part].least,
  maxHeight: `${limits[part].most * whole}cqh`,
  ...(size === undefined ? {} : { height: size }),
});

/** How each part is sized: across the page, or along it. */
const styles = { side: across, bottom: along } as const satisfies Record<Part, typeof across>;

export function Sized({
  part,
  label,
  className,
  unset,
  isShut = false,
  ref,
  children,
}: {
  readonly part: Part;
  /** What the part is, where it is a region of the page. */
  readonly label?: string;
  readonly className: string;
  /** The classes giving its size until a person sets one. */
  readonly unset: string;
  /** Shut, it is as small as what is left drawn in it: no size of a person's or the page's holds. */
  readonly isShut?: boolean;
  readonly ref?: Ref<HTMLDivElement>;
  readonly children: ReactNode;
}): ReactNode {
  const [{ [part]: size }] = useDivision();
  return (
    <div
      className={`${className} ${size === undefined && !isShut ? unset : ''}`}
      data-part={part}
      {...(ref === undefined ? {} : { ref })}
      {...(label === undefined ? {} : { 'aria-label': label, role: 'region' })}
      {...(isShut ? {} : { style: styles[part](part, size) })}
    >
      {children}
    </div>
  );
}

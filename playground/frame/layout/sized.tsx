/**
 * A part of the page a person may resize (sizes.ts): as wide, or as high, as they made it, else as
 * the page's own classes have it. Its edge (edge.tsx) reads what it measures off it.
 */

import type { ReactNode, Ref } from 'react';
import { type Part, useDivision } from './sizes.ts';

/** Which way each part is sized. */
const sides = { explorer: 'width', panels: 'width', timeline: 'height' } as const satisfies Record<
  Part,
  'width' | 'height'
>;

export function Sized({
  part,
  label,
  className,
  unset,
  ref,
  children,
}: {
  readonly part: Part;
  /** What the part is, where it is a region of the page. */
  readonly label?: string;
  readonly className: string;
  /** The classes giving its size until a person sets one. */
  readonly unset: string;
  readonly ref?: Ref<HTMLDivElement>;
  readonly children: ReactNode;
}): ReactNode {
  const [{ [part]: size }] = useDivision();
  return (
    <div
      className={`${className} ${size === undefined ? unset : ''}`}
      data-part={part}
      {...(ref === undefined ? {} : { ref })}
      {...(label === undefined ? {} : { 'aria-label': label, role: 'region' })}
      style={size === undefined ? {} : { [sides[part]]: size }}
    >
      {children}
    </div>
  );
}

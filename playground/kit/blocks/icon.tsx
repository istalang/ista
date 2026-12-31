/** An icon drawn in outline on a square of 16, in the colour of what it stands in. */

import type { ReactNode } from 'react';

export function Icon({
  path,
  tone = '',
  size = 16,
}: {
  readonly path: string;
  readonly tone?: string;
  /** How large it is drawn, in pixels; its lines keep their weight. */
  readonly size?: number;
}): ReactNode {
  return (
    <svg
      aria-hidden="true"
      className={`flex-none ${tone}`}
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.2"
      vectorEffect="non-scaling-stroke"
      viewBox="0 0 16 16"
      width={size}
    >
      <path d={path} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

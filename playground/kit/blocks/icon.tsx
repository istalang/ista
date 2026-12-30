/** An icon drawn in outline on a square of 16, in the colour of what it stands in. */

import type { ReactNode } from 'react';

export function Icon({
  path,
  tone = '',
}: {
  readonly path: string;
  readonly tone?: string;
}): ReactNode {
  return (
    <svg
      aria-hidden="true"
      className={`flex-none ${tone}`}
      fill="none"
      height="16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.2"
      viewBox="0 0 16 16"
      width="16"
    >
      <path d={path} />
    </svg>
  );
}

/**
 * An icon drawn in outline on a square of 16, in the colour of what it stands in, and the drawings
 * of what a press does, by name: one each, whoever offers it. A panel's own icon is named by the
 * package (place/panel-icon.tsx); the run's controls are drawn apart, in two parts on a square of
 * 20 (view/pace/controls/control.tsx).
 */

import type { ReactNode } from 'react';

/** What a press does, drawn: to close a tab, to clear a list. */
const actions = {
  close: 'M4.500 4.500l7 7M11.500 4.500l-7 7',
  clear: 'M2.5 4h5M2.5 8h7.5M2.5 12h7.5M10 2.5l3.2 3.2M13.2 2.5 10 5.7',
} as const;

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

/** The icon of what a press does, by its name. */
export function ActionIcon({ name }: { readonly name: keyof typeof actions }): ReactNode {
  return <Icon path={actions[name]} />;
}

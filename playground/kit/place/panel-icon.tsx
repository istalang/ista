/**
 * The page's icons by name (`PanelIcon`, the package's): the ones a panel may stand under in the
 * page's bar, which its declaration names, and which a panel draws in its own rows (a database
 * beside its name). The page keeps one look, so a panel names an icon and brings no drawing. A
 * name added there is drawn here, or this table does not compile.
 */

import type { PanelIcon as IconName } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Icon } from '../blocks/icon.tsx';

const paths = {
  files: 'M5 1.8h5l3 3v6.700H5zM10 1.800v3h3M5 4.500H3v9.700h7v-2.700',
  start: 'M5 3v10l8-5z',
  debugger:
    'M5.5 7a2.5 2.5 0 0 1 5 0v3a2.5 2.5 0 0 1-5 0zM6.300 4.800 5 3.500M9.700 4.800 11 3.500M5.500 8.500H3M13 8.500h-2.500M5.700 10.800 3.500 12.500M10.300 10.800l2.200 1.700',
  calls: 'M2.500 5.500h10M10 3l2.500 2.500L10 8M13.500 10.500h-10M6 8l-2.500 2.500L6 13',
  database:
    'M3 4.300c0-1 2.200-1.800 5-1.800s5 .8 5 1.800v7.400c0 1-2.200 1.800-5 1.800s-5-.8-5-1.800zM3 4.300c0 1 2.200 1.800 5 1.800s5-.8 5-1.800M3 8c0 1 2.200 1.800 5 1.800s5-.8 5-1.800',
  mail: 'M2.500 4h11v8h-11zM2.500 4.500 8 9l5.500-4.500',
  list: 'M5.500 4.500h8M5.500 8h8M5.500 11.500h8M2.500 4.500h.5M2.500 8h.5M2.500 11.500h.5',
  box: 'M2.500 5 8 2.500 13.500 5v6L8 13.500 2.500 11zM2.500 5 8 7.500 13.500 5M8 7.500v6',
} as const satisfies Record<IconName, string>;

export function PanelIcon({
  name,
  size,
  tone,
}: {
  readonly name: IconName;
  readonly size?: number;
  /** The colour it is drawn in, where not that of what it stands in. */
  readonly tone?: string;
}): ReactNode {
  return (
    <Icon
      path={paths[name]}
      {...(size === undefined ? {} : { size })}
      {...(tone === undefined ? {} : { tone })}
    />
  );
}

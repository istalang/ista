/**
 * The one rule of a panel's name (docs/arch/playground-plugins.md, Where a panel stands), in `open` and in a
 * place's `under` alike: a bare id is the namer's own panel, else one of the page's; another
 * plug-in's panel is named by its whole key (`panelKey`). No id is both: a plug-in's panel may
 * not take an id of the page's (runner/stand-ins/stand-in.ts).
 */

import type { EventOf } from '../../protocol/page-events.ts';
import { panelKey } from '../local/local-addresses.ts';

/** The key of the panel `name` names, said by a panel of the stand-in `by`; the page itself with none. */
export function panelNamed(
  name: string,
  by: string | undefined,
  standIns: ReadonlyMap<string, Pick<EventOf<'standIn'>, 'panels'>>,
): string {
  const isOwn = by !== undefined && standIns.get(by)?.panels.some(({ id }) => id === name);
  return isOwn === true ? panelKey(by, name) : name;
}

/**
 * The panels a page lists (docs/work/playground/design.md §4.1, §10): the frame's own, under
 * "Playground", then each stand-in's, under the package its host module is of.
 *
 * A plug-in's panel is keyed `<stand-in>/<panel id>`: the key `LoadPanel` takes, a `panel` event
 * names and one panel opens another by. The local server spells the same key
 * (docs/work/playground/contracts.md §6, `panelKey`, the package's once `ista dev` is merged).
 */

import type { Viewed } from '@istalang/ista/playground';
import { panelKey } from '../../package-stubs.ts';
import { type BuiltIn, builtIns } from '../../panels/built-in.ts';

export interface PanelShown {
  readonly key: string;
  readonly title: string;
  /** The heading its tab stands under where the tabs are a list. */
  readonly group: string;
  /** One of the frame's own. */
  readonly builtIn?: BuiltIn;
  /** A plug-in's: the stand-in it is of, and where it is from, in words. */
  readonly standIn?: string;
  readonly from?: string;
}

const OWN = 'Playground';

/** Every panel listed, in the order of their tabs; `hasReader` where the page shows source read only. */
export function panelsListed(
  { standIns }: Pick<Viewed, 'standIns'>,
  hasReader: boolean,
): readonly PanelShown[] {
  const own = builtIns
    .filter(({ needsReader }) => needsReader === undefined || hasReader)
    .map((builtIn): PanelShown => ({ key: builtIn.id, title: builtIn.title, group: OWN, builtIn }));
  const plugged = [...standIns.values()].flatMap(({ standIn, host, package: named, panels }) =>
    panels.map(
      ({ id, title }): PanelShown => ({
        key: panelKey(standIn, id),
        title,
        group: named?.name ?? host,
        standIn,
        from: named === undefined ? `From ${host}.` : `From ${named.name} ${named.version}.`,
      }),
    ),
  );
  return [...own, ...plugged];
}

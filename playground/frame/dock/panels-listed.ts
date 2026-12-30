/**
 * The panels a page lists (playground/README.md, Page rules): the frame's own, under
 * "Playground", then each stand-in's, under the package its host module is of.
 *
 * A plug-in's panel is keyed `<stand-in>/<panel id>`: the key `LoadPanel` takes, a `panel` event
 * names and one panel opens another by. The local server spells the same key
 * (`panelKey`, the package's).
 */

import { panelKey, type Viewed } from '@istalang/ista/playground';
import { type BasePanel, builtIns } from '../../panels/built-in.ts';

interface Listed {
  readonly key: string;
  readonly title: string;
  /** The heading its tab stands under where the tabs are a list. */
  readonly group: string;
}

/** A panel listed: one of the frame's own, or a stand-in's, whose module the page loads. */
export type PanelShown = Listed &
  (
    | { readonly kind: 'own'; readonly panel: BasePanel }
    | {
        readonly kind: 'plugged';
        readonly standIn: string;
        /** Where it is from and what its stand-in is, in words. */
        readonly from: string;
      }
  );

const OWN = 'Playground';

/** Every panel listed, in the order of their tabs; `hasReader` where the page shows source read only. */
export function panelsListed(
  { standIns }: Pick<Viewed, 'standIns'>,
  hasReader: boolean,
): readonly PanelShown[] {
  const own = builtIns
    .filter(({ needsReader }) => needsReader === undefined || hasReader)
    .map(
      ({ id, title, panel }): PanelShown => ({ kind: 'own', key: id, title, group: OWN, panel }),
    );
  const plugged = [...standIns.values()].flatMap(
    ({ standIn, host, package: named, panels, summary }) =>
      panels.map(
        ({ id, title }): PanelShown => ({
          kind: 'plugged',
          key: panelKey(standIn, id),
          title,
          group: named?.name ?? host,
          standIn,
          from: [
            named === undefined ? `From ${host}.` : `From ${named.name} ${named.version}.`,
            ...(summary === undefined ? [] : [summary]),
          ].join(' '),
        }),
      ),
  );
  return [...own, ...plugged];
}

/**
 * The panels a page lists (docs/arch/playground-plugins.md, Where a panel stands): the page's own, then each
 * stand-in's, every one with the place it says it stands at. One list, read the same whoever
 * brought a panel: nothing that draws one asks which it is.
 *
 * A plug-in's panel is keyed `<stand-in>/<panel id>`: the key `LoadPanel` takes, a `panel` event
 * names and one panel opens another by. The local server spells the same key
 * (`panelKey`, the package's).
 */

import { itemName, type PanelPlace, panelKey, type Viewed } from '@istalang/ista/playground';
import { hostName } from '../../kit/words/hosts.ts';
import type { BasePanel, BuiltIn } from '../../panels/built-in.ts';

/** A panel listed: one of the page's own, or a stand-in's, whose module the page loads. */
export type PanelShown = {
  readonly key: string;
  readonly title: string;
  readonly place: PanelPlace;
} & (
  | { readonly kind: 'own'; readonly panel: BasePanel }
  | {
      readonly kind: 'plugged';
      readonly standIn: string;
      /** The package its host module is of, by which the page says whose panel it is. */
      readonly from: string;
    }
);

/** Every panel listed, the page's `own` first, each kind in the order it was listed in. */
export function panelsListed(
  own: readonly BuiltIn[],
  { standIns }: Pick<Viewed, 'standIns'>,
): readonly PanelShown[] {
  const plugged = [...standIns.values()].flatMap(({ standIn, panels, ...hosted }) =>
    panels.map(
      ({ id, title, place }): PanelShown => ({
        kind: 'plugged',
        key: panelKey(standIn, id),
        title,
        place,
        standIn,
        from: hostName(hosted),
      }),
    ),
  );
  return [
    ...own.map(({ id, ...panel }): PanelShown => ({ kind: 'own', key: id, ...panel })),
    ...plugged,
  ];
}

/** What tells the panel keyed `panel`, opened at `item`, from every other and from itself at another item. */
export const panelAtId = (panel: string, item: unknown): string =>
  `panel:${panel}:${itemName(item)}`;

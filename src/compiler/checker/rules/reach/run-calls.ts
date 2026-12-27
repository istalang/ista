/**
 * Every call running some code makes, whatever its types: the calls of index.ts with nothing left
 * out for being the same in every instantiation. What a rule over one declaration's code judges
 * (../annotations/compile-time.ts), where index.ts asks what an instantiation makes anew.
 *
 * - The calls written, through the witnesses they pass and waits (`writtenCallsIn`).
 * - The calls of the witnesses a value carries into an `any` (§8.3), which a call through the
 *   `any` runs wherever it is made (carried-witnesses.ts).
 * - The calls the type entries of the types its values hold run: a `dispose` run as code (§16),
 *   which runs wherever the last holder lets go, a value handed in among them, and the codec
 *   writing an instance's outcome (§17.4), once per held type (`entryCallsOf`).
 */

import type { NodeOf } from '../../../syntax/tree/node.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import { callsMadeWith, type ReachedCall } from '../../surface/calls/call-walks.ts';
import { conversionsPutBy } from '../../types/fitting/any-conversions.ts';
import { heldTypes } from '../../types/properties/value-walk.ts';
import { callsPutIn } from './carried-witnesses.ts';
import { entryCallsOf, type ReachSeams, writtenCallsIn } from './index.ts';

/**
 * The calls running `bodies` makes (the banner), each at the node making it: those of the sites
 * `within` takes alone, where only a part of the bodies is asked of. A held type's entry is then
 * the part's first site holding it, so a part is chosen before its entries are.
 */
export function callsRunBy(
  checker: ReachSeams,
  bodies: readonly CheckedBody[],
  within: (site: NodeOf<string>) => boolean = () => true,
): readonly ReachedCall[] {
  const carried = bodies
    .flatMap((body) => conversionsPutBy(checker, body))
    .filter(({ site }) => within(site))
    .flatMap(({ site, conversion }) =>
      (callsPutIn(checker, conversion) ?? []).map((call) => ({ site, call })),
    );
  const held = new Set<string>();
  const entries = bodies
    .flatMap((body) => body.madeTypes())
    .filter(({ site }) => within(site))
    .flatMap(({ site, type }) =>
      heldTypes(checker, type).flatMap((part) => {
        const key = checker.typeKeys.typeKey(part);
        if (held.has(key)) {
          return [];
        }
        held.add(key);
        return entryCallsOf(checker, part)
          .flatMap(callsMadeWith)
          .map((call) => ({ site, call }));
      }),
    );
  const written = writtenCallsIn(checker, bodies).filter(({ site }) => within(site));
  return [...written, ...carried, ...entries];
}

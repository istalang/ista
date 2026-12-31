/**
 * The Order example's host module: a card and a mailbox kept in memory, as a stand-in a
 * playground shows (docs/arch/playground-plugins.md). Its state is the module's own, so each
 * run starts it clean.
 */

import { successOf } from '@istalang/ista/host';
import type { Base, PlaygroundPart } from '@istalang/ista/playground';

interface Charge {
  readonly customer: string;
  readonly amount: string;
}

const charges: Charge[] = [];
const told: string[] = [];
let base: Base | undefined;

const publish = () => base?.publish({ charges: [...charges], told: [...told] });
const receipt = (id: number) => successOf({ id: BigInt(id) });

export default {
  '/pkg/main.charge(String, Int)': (customer: string, amount: bigint) => {
    charges.push({ customer, amount: String(amount) });
    publish();
    return Promise.resolve(receipt(charges.length));
  },
  '/pkg/main.tell(String, String)': (customer: string, text: string) => {
    told.push(`${customer}: ${text}`);
    publish();
    return Promise.resolve(receipt(told.length));
  },
};

export const playground: PlaygroundPart = {
  id: 'shop',
  summary: 'A card and a mailbox, kept in memory',
  connect: (given) => {
    base = given;
    publish();
  },
};

/**
 * The Leave request example's host module: who manages whom, and a mailbox kept in memory, as a
 * stand-in a playground shows (docs/arch/playground-plugins.md). It answers no `askManager`: the
 * person does, as the manager.
 */

import { successOf } from '@istalang/ista/host';
import type { Base, PlaygroundPart } from '@istalang/ista/playground';

const managers: Readonly<Record<string, string>> = { sara: 'mina', reza: 'omid' };
const sent: string[] = [];
let base: Base | undefined;

const publish = () => base?.publish({ sent: [...sent] });

export default {
  '/pkg/main.managerOf(String)': (employee: string) => managers[employee] ?? 'mina',
  '/pkg/main.notify(String, String)': (person: string, text: string) => {
    sent.push(`${person}: ${text}`);
    publish();
    return Promise.resolve(successOf(`message ${sent.length}`));
  },
};

export const playground: PlaygroundPart = {
  id: 'people',
  summary: 'Who manages whom, and the messages sent, kept in memory',
  connect: (given) => {
    base = given;
    publish();
  },
};

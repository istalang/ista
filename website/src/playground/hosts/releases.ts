/**
 * The Rollout example's host module: the stages a version reached, kept in memory, as a stand-in
 * a playground shows (docs/work/playground/design.md §4).
 */

import type { Base, PlaygroundPart } from '@istalang/ista/playground';

const deployed: string[] = [];
let base: Base | undefined;

export default {
  '/pkg/main.deploy(String, String)': (version: string, stage: string) => {
    deployed.push(`${version} to ${stage}`);
    base?.publish({ deployed: [...deployed] });
    return Promise.resolve({ _type: 'Ok', value: BigInt(deployed.length) });
  },
};

export const playground: PlaygroundPart = {
  id: 'releases',
  summary: 'The stages each version reached, kept in memory',
  connect: (given) => {
    base = given;
    given.publish({ deployed: [] });
  },
};

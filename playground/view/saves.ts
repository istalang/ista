/**
 * A context's saves, read off the run's moments (docs/arch/playground.md, The run): a save is a
 * moment, and whoever lists saves alone reads them here.
 */

import { type EventOf, streamOf, type Viewed } from '@istalang/ista/playground';

/** A save: the moment it is, and the context that saved. */
export interface Save extends Pick<EventOf<'moment'>, 'moment' | 'at' | 'site'> {
  readonly context: string;
}

/** Every save of the run, in order. */
export function savesOf({ moments, contexts }: Pick<Viewed, 'moments' | 'contexts'>): Save[] {
  const saving = new Map([...contexts.keys()].map((name) => [streamOf({ context: name }), name]));
  return moments.flatMap(({ moment, stream, at, site, what }) => {
    const context = saving.get(stream);
    return what.kind === 'saved' && context !== undefined ? [{ moment, at, site, context }] : [];
  });
}

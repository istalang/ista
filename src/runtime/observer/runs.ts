/**
 * Which run a host is told of, or names (`RunNamed`).
 */

/**
 * A run by what it is and its name: an instance, whose durable runs follow each other, or a live
 * run. The one shape wherever a host is told which run, or says which: an instance and a live run
 * may bear one name (a start `main` calling into a context `main`), so a name alone, or a flag
 * beside it, would have each reader work out which.
 */
export interface RunNamed {
  readonly kind: 'instance' | 'live';
  readonly name: string;
}

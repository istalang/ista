/**
 * What checking a body recorded, as its facts are read from it (index.ts): its records
 * (contexts/body/body-records.ts), the two units whose records their own rules read (the loop each
 * exit names, the reads narrowing narrowed), what it produces, and the roots it was checked from;
 * and how a written node a desugaring rebuilt reads at its core. None of it reaches the checker
 * that checked the body, so a later revision takes the body over holding nothing of it.
 */

import type { NodeOf } from '../../../../syntax/tree/node.ts';
import type { NarrowedReads } from '../../../constructs/narrowing/narrowed-reads.ts';
import type { LabelTargets } from '../../../constructs/statements/loops.ts';
import type { BodyRecords } from '../../../contexts/body/body-records.ts';
import type { Pass, PassRecords } from '../../../contexts/passes/passes.ts';
import type { FlowSource } from '../../../rules/flow/build/index.ts';
import type { Type } from '../../../types/type/index.ts';

/** What checking a body recorded (the banner). */
export interface RecordedBody {
  readonly records: BodyRecords;
  readonly labels: LabelTargets;
  readonly narrowedReads: NarrowedReads;
  readonly result: Type;
  /** What its flows are built from: the roots it was checked from. */
  readonly flows: FlowSource;
}

/**
 * `site`, or what a desugaring rebuilt it as (checker/constructs/desugaring/), whose records answer
 * for it.
 */
export function coreAt<Key extends NodeOf<string>>(
  { records }: RecordedBody,
  pass: Pass,
  site: NodeOf<string>,
): Key {
  // A site's core is a call, a site of the same records.
  return (records.cores.get(site, pass) ?? site) as Key;
}

/** `records`, which a written node a desugaring rebuilt reads at its core (`coreAt`). */
export function throughCore<Written extends NodeOf<string>, Key extends Written, Record>(
  recorded: RecordedBody,
  pass: Pass,
  records: PassRecords<Key, Record>,
): PassRecords<Written, Record> {
  return {
    get: (site) => records.get(coreAt(recorded, pass, site)),
    has: (site) => records.has(coreAt(recorded, pass, site)),
  };
}

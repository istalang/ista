/**
 * What checking a body recorded, as its facts are read from it (index.ts): its records
 * (contexts/body/body-records.ts), the reads narrowing narrowed, a unit whose rule reads its own
 * records, what it produces, and the roots it was checked from;
 * and how a written node a desugaring rebuilt reads at its core. None of it reaches the checker
 * that checked the body, so a later revision takes the body over holding nothing of it.
 */

import type { FieldLoopHeader } from '../../../../syntax/expressions/collections.ts';
import type { NodeOf } from '../../../../syntax/tree/node.ts';
import type { NarrowedReads } from '../../../constructs/narrowing/narrowed-reads.ts';
import type { BodyRecords } from '../../../contexts/body/body-records.ts';
import type { Pass, PassRecords } from '../../../contexts/passes/passes.ts';
import type { FlowSource } from '../../../rules/flow/build/index.ts';
import type { Type } from '../../../types/type/index.ts';

/** What checking a body recorded (the banner). */
export interface RecordedBody {
  readonly records: BodyRecords;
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

/**
 * The pass of the field loop `header` heads that a field named `field` runs, as `pass` checked the
 * loop: the one naming it, else the pass of the others; undefined where the loop has neither.
 */
export function passRunBy(
  { records }: RecordedBody,
  pass: Pass,
  header: FieldLoopHeader,
  field: string,
) {
  const passes = records.fieldPasses.get(header, pass) ?? [];
  return (
    passes.find(({ visits }) => visits.kind === 'field' && visits.name === field) ??
    passes.find(({ visits }) => visits.kind === 'others')
  );
}

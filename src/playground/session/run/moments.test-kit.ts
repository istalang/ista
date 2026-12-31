/** Moments as a test reads them: each in brief, one stream's alone, and the rules any run's keep. */

import { type Awaited, callAwaited } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';

type Moment = EventOf<'moment'>;

/** A moment in brief: whose it is, what happened, and what it awaited or was answered by. */
export function brief(moment: Moment): string {
  const awaited = on(moment)
    .map((each) => (each.kind === 'instance' ? each.instance : (callAwaited(each) ?? each.kind)))
    .join('+');
  return [moment.stream, moment.what.kind, ...(awaited === '' ? [] : [awaited])].join(' ');
}

function on({ what, stood }: Moment): readonly Awaited[] {
  if (what.kind === 'awaited') {
    return stood.waits;
  }
  return what.kind === 'answered' ? [what.on] : [];
}

/** Those of `moments` that happened in `stream`. */
export const of = (moments: readonly Moment[], stream: string) =>
  moments.filter((moment) => moment.stream === stream);

const ends = new Set<Moment['what']['kind']>(['returned', 'failed', 'unsettled']);

/** The rules `now` breaks standing after `before` in its stream, each in a word. */
function brokenBy({ stream, step, what, stood }: Moment, before: Moment | undefined): string[] {
  const isStart = stream.startsWith('start:');
  const after = before?.what.kind;
  const rules: readonly (readonly [string, boolean])[] = [
    ['begins first', (before === undefined) === (what.kind === 'began')],
    ['steps never go back', before?.step === undefined || (step ?? -1) >= before.step],
    [
      'an answer and a call stand where the moment before did',
      (what.kind !== 'answered' && what.kind !== 'called') || step === before?.step,
    ],
    ['awaits something', what.kind !== 'awaited' || stood.waits.length > 0],
    ['a context alone saves', what.kind !== 'saved' || !isStart],
    [
      'a save follows a wait or a return',
      what.kind !== 'saved' || after === 'awaited' || after === 'returned',
    ],
    ["nothing follows a start's end", !(isStart && after !== undefined && ends.has(after))],
  ];
  return rules.filter(([, holds]) => !holds).map(([rule]) => rule);
}

/**
 * What `moments` break of the rules that hold of any run's, whatever ran (contracts.md §7.1):
 * numbered by one from 0, in the order of the clock, and each stream's own order (`brokenBy`).
 */
export function flaws(moments: readonly Moment[]): string[] {
  const last = new Map<string, Moment>();
  return moments.flatMap((now, index) => {
    const before = last.get(now.stream);
    last.set(now.stream, now);
    const broken = [
      ...(now.moment === index ? [] : ['numbered by one']),
      ...(now.at >= (moments[index - 1]?.at ?? now.at) ? [] : ['in the order of the clock']),
      ...brokenBy(now, before),
    ];
    return broken.map((rule) => `moment ${now.moment}, ${brief(now)}: ${rule}`);
  });
}

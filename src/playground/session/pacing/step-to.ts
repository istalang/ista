/**
 * A step a person asks for (docs/arch/playground.md, Stepping): answered at once with its place
 * where what already ran holds it, nothing run; else the run is let go on until it does
 * (index.ts, `stepUntil`). Decided here, never by a page letting one thing through after another:
 * what passes meanwhile is the session's order, and a page's look in between would be late.
 */

import type { Answered, StepAsked, Stepped } from '../../protocol/page-commands.ts';
import { refused } from '../../protocol/page-commands.ts';
import type { Place } from '../../protocol/place.ts';
import { sameRan, streamOf } from '../../protocol/ran-by.ts';
import { done } from '../commands/command-answers.ts';
import type { Pacing, StepEnd } from './index.ts';

/** Where the step `asked` stands, in the run `pacing` paces. */
export async function stepTo(asked: StepAsked, pacing: Pacing): Promise<Answered<'stepTo'>> {
  const { kept } = pacing;
  const { way, of } = asked;
  const { places, standing } = kept;
  pacing.hold();
  /**
   * Where it stands in what ran: the breakpoint come to first on the way there, or there. On a
   * line with one it stands at that, as play stopping there does: one rule of standing at a
   * breakpoint, however the run came to it.
   */
  const landed = (): Place | undefined => {
    const place = places.of(asked);
    const hit = way === 'back' ? undefined : pacing.hits.after(asked.after ?? asked.from, place);
    if (hit !== undefined) {
      pacing.standAt(hit, 'paused');
    }
    return hit ?? place;
  };
  const ran = landed();
  if (ran !== undefined) {
    return done({ place: ran });
  }
  if (way === 'back') {
    return refused('This is the first line it ran.');
  }
  const awaited = way === 'context' ? kept.personAwaited(of) : undefined;
  if (awaited !== undefined && !sameRan(awaited.by, of)) {
    // Another holds it back by a question: that one is gone to, where it waits, nothing run.
    return done({ place: places.newest(streamOf(awaited.by)) });
  }
  const newest = () => places.newest(streamOf(of));
  const isOver = () => way !== 'context' && standing.isDone(of);
  /** Where the step stands as it ends by `end`, said as it does: nothing passes before it. */
  const stood = (end: StepEnd): Stepped => {
    const place = landed();
    if (place !== undefined) {
      return { place };
    }
    // What it stepped being over, its end is where a step goes, once: then nothing of it is left.
    const last = newest();
    const isAtEnd = (end === 'there' || isOver()) && last?.moment !== asked.from?.moment;
    if (isAtEnd) {
      return { place: last };
    }
    const call = end === 'person' ? kept.personAwaited(of)?.call : undefined;
    const short = end === 'there' ? 'nothing' : end;
    return { place: last, short, ...(call === undefined ? {} : { call }) };
  };
  if (isOver()) {
    return done(stood('there'));
  }
  const stepped = await new Promise<Stepped>((resolve) => {
    pacing.stepUntil({
      isThere: () => isOver() || places.of(asked) !== undefined,
      // Any other context will do, so none that waits holds it back.
      hangs: () => way !== 'context' && kept.personAwaited(of) !== undefined,
      ends: (end) => resolve(stood(end)),
    });
  });
  return done(stepped);
}

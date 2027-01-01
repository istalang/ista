/**
 * A step a person asks for (docs/arch/playground.md, Stepping): answered at once with its place
 * where what already ran holds it, nothing run; else the run is let go on until it does
 * (index.ts, `stepUntil`). Decided here, never by a page letting one thing through after another:
 * what passes meanwhile is the session's order, and a page's look in between would be late.
 * A step that looks back runs nothing and stops at no breakpoint: back with no place is refused,
 * back into with none is answered so, nothing having returned there (protocol/page-commands.ts).
 */

import type { Answered, StepAsked, Stepped } from '../../protocol/page-commands.ts';
import { isStepForward, refused } from '../../protocol/page-commands.ts';
import { streamOf, trackOf } from '../../protocol/ran-by.ts';
import type { Place } from '../../protocol/seen/place.ts';
import { done } from '../commands/command-answers.ts';
import type { Pacing, StepEnd } from './index.ts';

/** Where the step `asked` stands, in the run `pacing` paces. */
export async function stepTo(given: StepAsked, pacing: Pacing): Promise<Answered<'stepTo'>> {
  const { kept } = pacing;
  const { places, standing } = kept;
  // Stepped where it stands, a job's stream or its context's: whose present it then comes to.
  const asked: StepAsked = { ...given, of: places.stoodBy(given) };
  const { way, of } = asked;
  pacing.hold();
  /**
   * Where it stands in what ran: the breakpoint come to first on the way there, or there. On a
   * line with one it stands at that, as play stopping there does: one rule of standing at a
   * breakpoint, however the run came to it.
   */
  const landed = (waits = true): Place | undefined => {
    const place = places.of(asked, waits);
    const hit = isStepForward(way)
      ? pacing.hits.after(asked.after ?? asked.from, place)
      : undefined;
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
  if (way === 'backInto') {
    return done({ place: undefined });
  }
  const newest = () => places.newest(streamOf(of));
  /**
   * A job over is its context's to go on from: nothing is left once both are, but what the
   * stand stepped into made and is still to begin.
   */
  const isOver = () =>
    standing.isDone(of) && standing.isDone(trackOf(of)) && !places.waitsForMade(asked);
  /** Where the step stands as it ends by `end`, said as it does: nothing passes before it. */
  const stood = (end: StepEnd): Stepped => {
    // What its stand made never began: the next line of the one stepping is where it stands.
    const place = landed() ?? landed(false);
    if (place !== undefined) {
      return { place };
    }
    // What it stepped being over, its end is where a step goes, once: then nothing of it is left.
    const ended = places.ended(of, asked.paths);
    const isAtEnd = (end === 'there' || isOver()) && ended?.moment !== asked.from?.moment;
    if (isAtEnd && ended !== undefined) {
      return { place: ended };
    }
    const last = newest();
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
      hangs: () => kept.personAwaited(of) !== undefined,
      ends: (end) => resolve(stood(end)),
    });
  });
  return done(stepped);
}

/**
 * What a place of a run shows a person, for the tests of places that must differ
 * (docs/arch/playground.md, Stepping): the lane, the line and its words, the call stack with its
 * values, and what is awaited or failed there, each read as the page reads it (line-stood.ts,
 * stack-there.ts, frame/code/code-looked.ts). Two places that show the same are one to a person,
 * whatever the toolbar says of each.
 */

import {
  linesStoppedOn,
  type PathsShown,
  type Place,
  type RecordedStep,
  ranOf,
  siteStoodOn,
  type View,
} from '@istalang/ista/playground';
import type { sessionTest } from '@istalang/ista/playground/testing/run';
import { stackOfPlace, stoodPlace } from './stack-there.ts';
import type { StepsRead } from './steps-read.ts';

type Done = ReturnType<typeof sessionTest>['done'];

/** What says all `place` shows, by the `paths` shown, over a run that has ended: equal for two places a person cannot tell apart. */
export function placesShown(
  { view, done }: { readonly view: View; readonly done: Done },
  paths: PathsShown,
): (place: Place) => Promise<string> {
  const whole = new Map<string, Promise<readonly RecordedStep[]>>();
  const stepsOf = (stream: string) => {
    const asked =
      whole.get(stream) ??
      done({ kind: 'steps', stream, from: 0, to: Number.MAX_SAFE_INTEGER }).then(
        ({ steps }) => steps,
      );
    whole.set(stream, asked);
    return asked;
  };
  const read: StepsRead = async (stream, from, to) =>
    (await stepsOf(stream)).filter(({ step }) => step >= from && step <= to);
  return async (place) => {
    const now = view.get();
    const moment = now.moments[place.moment];
    if (moment === undefined) {
      return 'no such place';
    }
    const { stream, stood } = moment;
    const ran = (await stepsOf(stream)).filter(
      ({ step }) => step <= (place.step ?? moment.step ?? -1),
    );
    const site = place.step === undefined ? linesStoppedOn(ran, paths)(moment) : siteStoodOn(ran);
    const at = await stoodPlace(now, ranOf(stream), place, read);
    const stack =
      at === undefined
        ? []
        : await stackOfPlace(
            async (asked) => (await done({ kind: 'variables', stream, paths, ...asked })).stack,
            at,
          );
    return JSON.stringify({
      lane: stream,
      site: site && { module: site.module, words: site.words ?? site.line },
      stack: stack.map(({ function: name, site: line, variables }) => [
        name,
        line?.line,
        variables,
      ]),
      // A step stands where its stream ran on: what it awaited or failed by is its stop's.
      awaited: place.step === undefined ? stood.waits : [],
      failed: place.step === undefined ? stood.error : undefined,
    });
  };
}

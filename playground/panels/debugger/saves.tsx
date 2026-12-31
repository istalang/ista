/**
 * The debugger's list of where what is selected stopped (the canvas, DebugReplay, DebugMain): a
 * context's saves, each said by what it had done as it saved, and a start's awaits, which save
 * nothing. A row looks at its moment, whatever the walk passes over: the page stands there, as it
 * was then. One made inside a library says so, its line being of the library's file.
 *
 * - **A row is its number, what it had done and when** (the drawing, NextDebug: "2 Awaiting
 *   takePayment … 12:09"): the time alone at its end, the day with it only where it is another
 *   day's. Its line and its whole date are the row's hint: the row leads to the line anyway.
 */

import {
  type BuildShown,
  isOfLibrary,
  type Moment,
  type RanBy,
  type Stretch,
  streamOf,
  stretchesOf,
  stretchOf,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Row } from '../../kit/blocks/row.tsx';
import { libraryWords } from '../../kit/words/library-words.ts';
import { siteWords, stoodLineWords } from '../../kit/words/sites.ts';
import { clockTime, dayAndTime, dayOf, monthDayAndTime, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../view/awaited/awaited-words.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { stretchWords } from '../../view/history/moment-words.ts';
import { lookBack } from '../../view/history/position.ts';

const NONE = 'None yet';

/** A library's line a moment stood on, by its file and whose it is; none where it is the program's own. */
function inLibrary({ site }: Moment, build: BuildShown | undefined): string | undefined {
  return site !== undefined && isOfLibrary(site.module)
    ? `${siteWords(site, build)}, ${libraryWords(site.module, build?.interface)}`
    : undefined;
}

/** When a save was made, as a row's end has room for: the time, and the day where it is not `now`'s. */
const whenWords = (at: number, now: number): string =>
  dayOf(at) === dayOf(now) ? clockTime(at) : monthDayAndTime(at);

/** The moment a row of `stretch` looks at: a context's save, a start's stop. */
const shownOf = ({ stop, saved }: Stretch, isStart: boolean): Moment | undefined => {
  if (!isStart) {
    return saved;
  }
  // What it ran as it waited (`ran`) stopped it nowhere new.
  return stop?.what.kind === 'ran' ? undefined : stop;
};

export function Stops({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  const { now } = session;
  const isStart = 'start' in ran;
  const run = now.run?.run;
  const year = yearOf(now.clock ?? 0);
  const awaited = awaitedWords(now);
  const stretches = stretchesOf(now.moments);
  const stretchLooked = now.position && stretchOf(stretches, now.position.moment);
  const rows = stretches
    .filter((stretch) => stretch.stream === streamOf(ran))
    .flatMap((stretch) => {
      const shown = shownOf(stretch, isStart);
      return shown === undefined ? [] : [{ stretch, shown }];
    });
  if (rows.length === 0) {
    return <Row title={NONE} tone="mute" />;
  }
  return rows
    .map((row, at) => ({ ...row, number: at + 1 }))
    .toReversed()
    .map(({ stretch, shown, number }) => {
      // The stretch the position stands in: the arrow of where a replay stands, on a lit row.
      const isLooked = stretch === stretchLooked;
      const stood = stretch.stop ?? shown;
      const library = inLibrary(stood, session.build?.taken);
      const did = [stretchWords(stretch, awaited), library]
        .filter((words) => words !== undefined)
        .join(', ');
      const line =
        library === undefined && stood.site !== undefined
          ? stoodLineWords(stood.site, session.build)
          : undefined;
      return (
        <Row
          end={whenWords(shown.at, now.clock ?? shown.at)}
          hint={[`${number} ${did}`, line, dayAndTime(shown.at, year)]
            .filter((words) => words !== undefined)
            .join(', ')}
          isCurrent={isLooked}
          isOn={isLooked}
          key={shown.moment}
          mono={true}
          onPress={
            run === undefined ? undefined : () => lookBack(session, { run, moment: shown.moment })
          }
          title={String(number)}
          value={did}
        />
      );
    });
}

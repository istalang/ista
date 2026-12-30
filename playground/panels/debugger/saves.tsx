/**
 * The debugger's list of where what is selected stopped (the canvas, DebugReplay, DebugMain): a
 * context's saves, each said by what it had done as it saved, and a start's awaits, which save
 * nothing. A row looks at its moment, whatever the walk passes over: the page stands there, as it
 * was then. One made inside a library says so, its line being of the library's file.
 */

import {
  type BuildShown,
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
import { siteWords } from '../../kit/words/sites.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../view/awaited/awaited-words.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { stretchWords } from '../../view/history/moment-words.ts';
import { lookBack } from '../../view/history/position.ts';

const NONE = 'None yet';

/**
 * The line a moment stood on, as a row says it: a library's by its file and whose it is, at the
 * row's end, where a statement as long as the row cannot push it out. None where it has no line.
 */
function onLine({ site }: Moment, build: BuildShown | undefined): string {
  if (site === undefined) {
    return '';
  }
  return site.library === true
    ? `${siteWords(site, build)}, ${libraryWords(site.module, build?.interface)}`
    : `line ${site.line}`;
}

/** The moment a row of `stretch` looks at: a context's save, a start's stop. */
const shownOf = (stretch: Stretch, isStart: boolean): Moment | undefined =>
  isStart ? stretch.stop : stretch.saved;

export function Stops({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  const { now: viewed } = session;
  const isStart = 'start' in ran;
  const run = viewed.run?.run;
  const year = yearOf(viewed.clock ?? 0);
  const awaited = awaitedWords(viewed);
  const stretches = stretchesOf(viewed.moments);
  const stretchLooked = viewed.position && stretchOf(stretches, viewed.position.moment);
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
      return (
        <Row
          end={[onLine(stretch.stop ?? shown, viewed.build?.taken), dayAndTime(shown.at, year)]
            .filter((words) => words !== '')
            .join(', ')}
          isCurrent={isLooked}
          isOn={isLooked}
          key={shown.moment}
          mono={true}
          onPress={
            run === undefined ? undefined : () => lookBack(session, { run, moment: shown.moment })
          }
          title={String(number)}
          value={stretchWords(stretch, awaited)}
        />
      );
    });
}

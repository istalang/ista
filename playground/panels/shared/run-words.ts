/**
 * How a run stands, in the page's words (the canvas, Words and Messages): how it ended, and where
 * a source line is, said the same in every panel and in the frame.
 */

import type { BuildShown, EventOf, RunEnd, Viewed } from '@istalang/ista/playground';
import { functionName } from '../../kit/words/names.ts';

type Site = NonNullable<EventOf<'save'>['site']>;

const ends: Readonly<Record<RunEnd['how'], string>> = {
  stopped: 'Stopped',
  finished: 'Ended',
  crashed: 'The run ended',
  panicked: 'The run ended',
  failed: 'The run ended',
};

/** How the run ended, as a panel's head says it; undefined while it has not. */
export function endedWords({ run }: Pick<Viewed, 'run'>): string | undefined {
  return run?.life === 'ended' ? ends[run.end?.how ?? 'finished'] : undefined;
}

/** Whether the run is over: what it left is shown, and nothing of it can be answered or moved. */
export const isEnded = ({ run }: Pick<Viewed, 'run'>): boolean => run?.life === 'ended';

/** Whether the lines shown are of a build older than the code, so they may have moved. */
export function mayHaveMoved({ build }: Pick<Viewed, 'build'>): boolean {
  return build !== undefined && (build.stale || build.offered !== undefined);
}

/** The source file of the module `module`, where the build lists its files. */
export function fileOf(module: string, build: BuildShown | undefined): string | undefined {
  return build?.files?.find((file) => file.module === module)?.path;
}

const folders = /^.*\//u;

/** A source line as a link names it: its file and line, or its module's name where no file is known. */
export function siteWords(site: Site, build: BuildShown | undefined): string {
  const file = fileOf(site.module, build) ?? site.module;
  return `${file.replace(folders, '')}:${site.line}`;
}

/** The name of the function a call's key spells, or a stand-in's own title of the call. */
export function callWords({ key, words }: EventOf<'call'>): string {
  return words?.title ?? functionName(key);
}

/** The name the session gives the start of the program's `main`. */
const mainStart = 'main';

/** Whether the program's `main` runs now. */
export const mainRuns = (viewed: Pick<Viewed, 'starts' | 'run'>): boolean =>
  viewed.starts.has(mainStart) && !isEnded(viewed);

/** Whether the run started with the program's `main`. */
export const ranMain = ({ starts }: Pick<Viewed, 'starts'>): boolean => starts.has(mainStart);

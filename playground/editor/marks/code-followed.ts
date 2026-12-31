/**
 * The code following what the page looks at (docs/arch/playground-plugins.md, `openSource`), in
 * either shell: a line gone to by a link, and the line the program stands on
 * (../../frame/code/code-looked.ts), each opened as its file's tab.
 *
 * - **A line of the project** is gone to as it stands now: the lines of a build older than the
 *   code may have moved, which whoever links one says (kit/words/sites.ts).
 * - A site in no file the page can name (the std's) is gone to nowhere: the code stays as it is.
 * - **A link takes the caret, the position does not:** a line a person asked for is theirs to
 *   type at; a line the page follows as a step is pressed leaves the focus on that button.
 * - **Where the program stands nowhere, what was shown before is shown again** if the line stood on
 *   led to another file: a library's line is come to by walking, and left by it. A file a link or
 *   the person opened stays.
 * - **The later wins,** a link or the line stood on moving; but a program that plays takes nobody
 *   from the code they type at, nor from another file they opened since it led them: its line
 *   comes and goes with every await. Paused, stepped or started again, it leads.
 */

import { isPlaying, type View, type Viewed } from '@istalang/ista/playground';
import type { CodeLooked } from '../../frame/code/code-looked.ts';
import {
  filesOf,
  fileTabIn,
  type MainOpen,
  type OpenFile,
} from '../../frame/places/main/main-open.ts';
import { fileShown, moduleShown } from '../../kit/words/sites.ts';

type Line = NonNullable<ReturnType<View['get']>['source']>;

/** Where a shell shows its code. */
export interface CodePlace {
  /** Goes to `line` of `file`, whose tab is shown; `focus` puts the caret there, where there is one. */
  readonly goTo: (file: string, line: Pick<Line, 'line' | 'column'>, focus: boolean) => void;
  /** Whether the person types in it. */
  readonly isTypedIn: () => boolean;
}

/**
 * Whether the file of the tab `from`, which the position led away from, is to be shown again: one
 * kept and closed since is not; one only looked at gave its tab to the file led to, and is while
 * there is such a file.
 */
const isWanted = (
  { file, isPreview }: OpenFile,
  tabs: readonly OpenFile[],
  viewed: Pick<Viewed, 'build'>,
): boolean =>
  isPreview ? moduleShown(file, viewed) !== undefined : tabs.some((tab) => tab.file === file);

/** Shows `file`: a link (`byLink`) is a person's look, the position only leads, under whatever stands in front. */
const showFile = (open: MainOpen, file: string, byLink: boolean): void =>
  byLink ? open.look(file) : open.lead(file);

/** Whether the page looks at the present of a program that plays. */
const isSeenPlaying = (viewed: Pick<Viewed, 'run' | 'position'>): boolean =>
  isPlaying(viewed) && viewed.position === undefined;

/**
 * Has `place`, whose tabs are `open`, follow what `view` looks at: what it gives is told of the
 * code as the page looks at it whenever either may have moved, and goes nowhere where none did.
 */
export function codeFollowed(
  view: Pick<View, 'get'>,
  open: MainOpen,
  place: CodePlace,
): (code: Pick<CodeLooked, 'at' | 'isRead'>) => void {
  let gone: Line | undefined;
  let stoodOn: string | undefined;
  /** The file the position led to, and the tab shown before it did. */
  let led: { readonly to: string; readonly from: OpenFile | undefined } | undefined;
  /** The file shown once the position last led, in the run there is. */
  let leftOn: string | undefined;
  /** Goes to `line`, a link's (`focus`) or the position's. */
  const goTo = (line: Line, focus: boolean) => {
    // A site is of what runs: the build in use names its file, or an error of the code its own.
    const file = fileShown(line.module, view.get());
    if (file === undefined) {
      return;
    }
    const { tabs, shown } = open.get();
    const isLedHere = led !== undefined && led.to === shown;
    if (!focus && file !== shown) {
      led = { to: file, from: isLedHere ? led?.from : fileTabIn(tabs, shown) };
    } else if (focus || !isLedHere) {
      led = undefined;
    }
    showFile(open, file, focus);
    place.goTo(file, line, focus);
  };
  /** The position leads nowhere now: the file it led to gives way to the one before. */
  const back = () => {
    const { tabs, shown } = open.get();
    const from = led?.to === shown ? led?.from : undefined;
    if (from !== undefined && isWanted(from, filesOf(tabs), view.get())) {
      open.lead(from.file);
    }
    led = undefined;
  };
  const follow = (at: CodeLooked['at']) => {
    const on = at && `${at.module}:${at.line}`;
    if (on === stoodOn) {
      return;
    }
    const isElsewhere = leftOn !== undefined && leftOn !== open.get().shown;
    if (isSeenPlaying(view.get()) && (isElsewhere || place.isTypedIn())) {
      stoodOn = undefined;
      return;
    }
    stoodOn = on;
    if (at === undefined) {
      back();
    } else {
      goTo(at, false);
    }
    leftOn = open.get().shown;
  };
  return ({ at, isRead }) => {
    const { source, run } = view.get();
    if (run?.life !== 'live') {
      leftOn = undefined;
    }
    // Where it stands is not known yet: that is not nowhere, which would lead back and on again.
    if (isRead) {
      follow(at);
    }
    if (source !== gone) {
      gone = source;
      if (source !== undefined) {
        goTo(source, true);
      }
    }
  };
}

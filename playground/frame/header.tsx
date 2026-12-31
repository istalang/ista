/**
 * The frame's header (the canvas, Shell): whose page it is, how the build stands, and the three
 * things done to the whole: its one button, reset, switch the theme. What is selected is chosen
 * in the debugger's tree and the timeline's tracks, which both show it: the header has no choice
 * of a context.
 *
 * - **One button, three words** (../view/top-action.ts): Stop while a run lives, Build while the
 *   code is not the build's in use, else Run main. Nothing builds by itself, so Build is the only
 *   way to a new build.
 * - **Run main is there wherever the program has a `main`**, locally too, and while no build
 *   has worked, disabled, since what the program has is not known yet. A `main` taking inputs
 *   opens Start instead: the header has no form.
 */

import type { ReactNode } from 'react';
import { Badge } from '../kit/blocks/badge.tsx';
import { Button } from '../kit/blocks/button.tsx';
import { builtInIds } from '../panels/built-in-ids.ts';
import { type BaseSession, saying, tell } from '../view/base-session.ts';
import { hasRan } from '../view/ran.ts';
import { type TopAction, topAction } from '../view/top-action.ts';
import type { Theme } from './layout/layout.ts';
import { buildWords } from './message/strip.ts';

const RUN = 'Run main';
const BUILD = 'Build';
const STOP = 'Stop';
const RESET = 'Reset…';
const ISTA = 'Ista';

/** Runs the program's `main`, or opens Start where it takes inputs. */
function runMain(session: BaseSession): void {
  const build = session.build?.taken;
  const main = build?.interface.starts.find(({ key }) => key === build.main);
  if (main === undefined) {
    return;
  }
  if (main.parameters.length > 0) {
    session.open(builtInIds.start);
  } else {
    saying(session.say, session.start(main.key));
  }
}

/** The top bar's one button, as `action` says. */
function TopButton({
  action,
  session,
}: {
  readonly action: TopAction;
  readonly session: BaseSession;
}): ReactNode {
  if (action.does === 'stop') {
    return (
      <Button onPress={() => tell(session, { kind: 'stop' })} tone="fail">
        {STOP}
      </Button>
    );
  }
  if (action.does === 'build') {
    return (
      <Button onPress={() => tell(session, { kind: 'build' })} tone="primary">
        {BUILD}
      </Button>
    );
  }
  return action.does === 'nothing' ? null : (
    <Button isDisabled={action.isRefused} onPress={() => runMain(session)} tone="primary">
      {RUN}
    </Button>
  );
}

export function Header({
  session,
  title,
  theme,
  onTheme,
  onReset,
}: {
  readonly session: BaseSession;
  /** What stands beside the brand: the page's own choice of an example, or the project's name. */
  readonly title: ReactNode;
  readonly theme: Theme;
  readonly onTheme: () => void;
  readonly onReset: () => void;
}): ReactNode {
  const { now } = session;
  const build = buildWords(now);
  const hasRun = hasRan(now);
  return (
    <header className="flex min-h-14 items-center gap-3.5 border-line border-b bg-pane px-4 py-2 small:flex-wrap small:gap-x-2.5 small:gap-y-2 small:px-3">
      <a
        aria-label={ISTA}
        className="flex items-center gap-2.5 font-semibold text-[15px] text-ink tracking-[-0.02em] no-underline"
        href="https://istalang.com"
      >
        <span
          aria-hidden="true"
          className="size-5 rounded-md bg-[linear-gradient(135deg,var(--color-amber)_0_50%,var(--color-ice)_50%_100%)]"
        />
        <span className="small:hidden">{ISTA}</span>
      </a>
      {title}
      <Badge tone={build.tone}>{build.words}</Badge>
      <span className="min-w-0 flex-1 small:hidden" />
      <div className="flex items-center gap-2">
        <TopButton action={topAction(now)} session={session} />
        <span className="small:hidden">
          <Button isDisabled={!hasRun} onPress={onReset}>
            {RESET}
          </Button>
        </span>
        <span className="small:hidden">
          <Button onPress={onTheme} tone="ghost">
            {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
        </span>
      </div>
    </header>
  );
}

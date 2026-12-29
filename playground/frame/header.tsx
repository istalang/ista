/**
 * The frame's header (the canvas, Shell): whose page it is, how the build stands, what is
 * selected, and the three things done to the whole: run `main`, reset, switch the theme.
 *
 * - **Run main is there wherever the program has a `main`** (design.md §10), locally too. A
 *   `main` taking inputs opens Start instead: the header has no form.
 * - The choice of a context lists what the debugger's tree does, in its order.
 */

import { sameRan } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge } from '../kit/blocks/badge.tsx';
import { Button } from '../kit/blocks/button.tsx';
import { type BaseSession, tell } from '../panels/shared/base-session.ts';
import { builtInIds } from '../panels/shared/built-in-ids.ts';
import { ranTree, standingWords } from '../panels/shared/ran-tree.ts';
import { isEnded, mainRuns } from '../panels/shared/run-words.ts';
import { refusalWords } from '../panels/start/start-words.ts';
import type { Theme } from './layout.ts';
import { buildWords } from './strip.ts';

const EVERYTHING = 'Everything';
const CONTEXT = 'Context';
const RUN = 'Run main';
const RESET = 'Reset…';
const ISTA = 'Ista';
const emSpace = '\u2003';

function ContextChoice({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const nodes = ranTree(viewed);
  if (nodes.length === 0) {
    return null;
  }
  const chosen = nodes.findIndex(({ ran }) => sameRan(ran, viewed.selection));
  const ended = isEnded(viewed);
  return (
    <label className="ml-3.5 flex min-w-0 flex-[0_1_330px] items-center gap-2.5 text-[13px] text-mute small:order-5 small:m-0 small:basis-full">
      <span>{CONTEXT}</span>
      <select
        className="min-h-8 min-w-0 max-w-[420px] flex-1 rounded-[7px] border border-line2 bg-raise px-2 py-1 font-medium text-[13.5px] text-ink small:min-h-11"
        onChange={(event) => session.select(nodes[Number(event.target.value)]?.ran)}
        value={chosen}
      >
        <option value={-1}>{EVERYTHING}</option>
        {nodes.map((node, at) => (
          <option key={`${node.isStart ? 'start' : 'context'}:${node.standing.name}`} value={at}>
            {`${emSpace.repeat(node.depth)}${node.words} (${standingWords(node, ended)})`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Runs the program's `main`, or opens Start where it takes inputs. */
function runMain(session: BaseSession): void {
  const build = session.viewed.build?.taken;
  const main = build?.interface.starts.find(({ key }) => key === build.main);
  if (main === undefined) {
    return;
  }
  if (main.parameters.length > 0) {
    session.open(builtInIds.start);
  } else {
    tell(session, { kind: 'start', function: main.key, arguments: '[]' });
  }
}

export function Header({
  session,
  title,
  theme,
  onTheme,
  onReset,
  stayedBehind,
}: {
  readonly session: BaseSession;
  /** What stands beside the brand: the page's own choice of an example, or the project's name. */
  readonly title: ReactNode;
  readonly theme: Theme;
  readonly onTheme: () => void;
  readonly onReset: () => void;
  /** The offered build the person stayed behind, which the header still offers. */
  readonly stayedBehind: number | undefined;
}): ReactNode {
  const { viewed } = session;
  const build = buildWords(viewed);
  const taken = viewed.build?.taken;
  const hasRun = viewed.starts.size + viewed.contexts.size > 0;
  const cannotRun = taken === undefined || refusalWords(session) !== undefined || mainRuns(viewed);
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
      {stayedBehind === undefined ? null : (
        <Button
          onPress={() => tell(session, { kind: 'takeBuild' })}
        >{`Switch to build ${stayedBehind}`}</Button>
      )}
      <ContextChoice session={session} />
      <span className="min-w-0 flex-1 small:hidden" />
      <div className="flex items-center gap-2">
        {taken?.main === undefined ? null : (
          <Button isDisabled={cannotRun} onPress={() => runMain(session)} tone="primary">
            {RUN}
          </Button>
        )}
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

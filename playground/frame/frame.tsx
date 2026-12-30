/**
 * The playground's frame (docs/arch/playground-plugins.md): the page around a session, in
 * its two modes and at its three widths. Header, one message, the body, the timeline.
 *
 * - **The mode is what `source` is:** an editor (the web shell's, beside one panel), or a reader
 *   of the project's files (two panels side by side, a list of every panel, the files read only).
 * - **It holds no run state:** everything of the run is the view's. Its own is what a person set
 *   on the page (page-state.ts): the open panels, the theme, what is typed, the position looked
 *   at.
 * - **Widths are the frame's own box:** above 1100px everything; to 760px one panel; below, the
 *   code or the panels, one at a time; below 360px it says it is too narrow.
 * - What a panel asks to open (`session.open`, a `file:line` link) is done here, once per ask.
 */

import { programName, type View, type Viewed } from '@istalang/ista/playground';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Button, type ButtonTone } from '../kit/blocks/button.tsx';
import { Segmented } from '../kit/blocks/segmented.tsx';
import { emptyPageState, PageStateContext, usePageState } from '../kit/page-state.ts';
import type { LoadPanel } from '../kit/panel.ts';
import { usePlayground } from '../kit/session/use-playground.ts';
import { builtInIds } from '../panels/built-in-ids.ts';
import { type BaseSession, baseSessionOf, type ReadSource, tell } from '../view/base-session.ts';
import type { CodeLooked } from '../view/history/code-looked.ts';
import { copyText } from './clipboard.ts';
import { CodePane } from './code-pane.tsx';
import { Slots, Tabs } from './dock/dock.tsx';
import { type PanelModules, usePanelModules } from './dock/panel-modules.ts';
import { type PanelShown, panelsListed } from './dock/panels-listed.ts';
import { addFonts } from './fonts.ts';
import { Header } from './header.tsx';
import { type Mode, type Side, useOpenPanels, useTheme } from './layout.ts';
import { CONNECTED_AGAIN, type StripDo, type StripShown, stripOf } from './strip.ts';
import { TimelineBar } from './timeline/timeline.tsx';

/** A message drawn under the header: what it says, and what can be done about it. */
interface Message {
  readonly tone: StripShown['tone'];
  /** Set on what a press did (strip.ts). */
  readonly isNote?: true;
  readonly words: string;
  readonly actions: readonly {
    readonly title: string;
    readonly tone: ButtonTone;
    readonly press: () => void;
  }[];
}

/** What the page's own source asks the person before it goes on: the frame's one message while it stands. */
export type SourceQuestion = Omit<Message, 'tone'>;

/** The code as a page edits it: its editor, the examples to choose among, and what it asks. */
export interface EditedSource {
  readonly editor: ReactNode;
  /** The file the editor shows, by its name. */
  readonly file?: string;
  /** The module of that file, as the build in use names it now; none where it lists none. */
  readonly module?: () => string | undefined;
  /** What leads back to the program while the editor shows another file, read only. */
  readonly back?: { readonly title: string; readonly press: () => void };
  /** Shows in the editor the code as the page looks at it: the run's marks, the line stood on. */
  readonly look?: (code: CodeLooked) => void;
  readonly examples?: ReactNode;
  readonly question?: SourceQuestion | undefined;
}

/** Where the page's code is: its own editor, with what chooses an example; or a reader of the project's files. */
export type FrameSource = EditedSource | { readonly read: ReadSource };

export interface FrameProps {
  readonly view: View;
  readonly loadPanel: LoadPanel;
  readonly source: FrameSource;
}

const stripTones: Readonly<Record<StripShown['tone'], string>> = {
  plain: 'border-line bg-raise',
  fail: 'border-err-l bg-err-t',
  you: 'border-amber-l bg-amber-t',
  wait: 'border-ice-l bg-ice-t',
};

function Strip({ tone, words, actions, isNote }: Message): ReactNode {
  // A note of a press lies over the page: pushing it down would move the code under the eye.
  const place = isNote
    ? 'absolute inset-x-3 bottom-full z-5 mb-2 rounded-lg border shadow-[0_8px_28px_oklch(0.1_0.01_250/0.5)]'
    : 'border-b';
  return (
    <div
      className={`flex flex-wrap items-center gap-3 px-4 py-2 text-[13.5px] text-ink ${place} ${stripTones[tone]}`}
      role="status"
    >
      <span className="min-w-[220px] flex-1">{words}</span>
      {actions.map(({ title, tone: its, press }) => (
        <Button key={title} onPress={press} tone={its}>
          {title}
        </Button>
      ))}
    </div>
  );
}

/**
 * The one message: the source's question before the frame's own strip, since the person asked
 * for what it answers; a lost session before both, since nothing is done until it is back.
 */
function messageOf(
  strip: StripShown | undefined,
  does: Readonly<Record<StripDo, () => void>>,
  question: SourceQuestion | undefined,
  isLost: boolean,
): Message | undefined {
  if (question !== undefined && !isLost) {
    return { tone: 'you', ...question };
  }
  return (
    strip && {
      ...strip,
      actions: strip.actions.map(({ title, tone, does: done }) => ({
        title,
        tone,
        press: does[done],
      })),
    }
  );
}

const trust: Readonly<Record<Mode, string>> = {
  web: 'Runs in this tab. Nothing is sent. A reload keeps your code, not what ran.',
  local:
    'Runs on this computer. A call is answered by a stand-in, by your project’s real connection, or by nobody, and then it waits for you. Reloading the page keeps this session. Restarting ista does not.',
};

/** The page-state key of what a press did, said in a note over the page. */
const noteKey = 'note';

/** What a press did, and where the page was as it was said. */
interface Note {
  readonly words: string;
  readonly at: string;
}

/** Says a note of the page as it stands then, which a step may have moved since it was drawn. */
function useSay(view: View): (words: string) => void {
  const [, setNote] = usePageState<Note | undefined>(noteKey, undefined);
  return (words) => setNote({ words, at: whereOf(view.get()) });
}

/** Where the page is: a note is of one place of one run of one program, and gone with the next. */
const whereOf = ({ session, run, build, position }: Viewed): string =>
  JSON.stringify([session, run?.run, build?.taken?.number, position]);

const TOO_NARROW = 'The playground needs a page at least 360 pixels wide.';

/** Does once what the view was last asked to open: a panel, or a source line. */
function useAsks(
  view: View,
  mode: Mode,
  openPanel: (key: string) => void,
  setSide: (side: Side) => void,
): void {
  const { opened, source } = usePlayground(view);
  const done = useRef({ opened, source });
  useEffect(() => {
    if (opened !== undefined && opened !== done.current.opened) {
      openPanel(opened.panel);
      setSide('panels');
    }
    if (source !== undefined && source !== done.current.source) {
      if (mode === 'local') {
        openPanel(builtInIds.source);
      } else {
        setSide('code');
      }
    }
    done.current = { opened, source };
  });
}

/**
 * Says once that a lost session is reached again: the same one, or another than the page knew,
 * since `ista` was restarted.
 */
function useReachedNote(
  { session, lost }: Pick<Viewed, 'session' | 'lost'>,
  say: (note: string) => void,
): void {
  const known = useRef({ session, lost });
  useEffect(() => {
    const before = known.current;
    if (before.session !== undefined && session !== undefined && before.session !== session) {
      say('Connected again, but the playground was restarted. This is a fresh session.');
    } else if (before.lost && !lost) {
      say(CONNECTED_AGAIN);
    }
    known.current = { session: session ?? before.session, lost };
  });
}

/** The one message of the page, with what each of its actions does. */
function useMessage(
  view: View,
  session: BaseSession,
  question: SourceQuestion | undefined,
): {
  readonly message: Message | undefined;
  readonly stayedBehind: number | undefined;
  readonly askReset: () => void;
} {
  const { now } = session;
  const [noted, setNote] = usePageState<Note | undefined>(noteKey, undefined);
  const note = noted?.at === whereOf(now) ? noted.words : undefined;
  const [resetAsked, setResetAsked] = usePageState('reset-asked', false);
  const [stayed, setStayed] = usePageState<number | undefined>('stayed-behind', undefined);
  const offered = now.build?.offered?.number;
  const stayedBehind = offered !== undefined && offered === stayed ? offered : undefined;
  const strip = stripOf(now, { resetAsked, stayedBehind, note });
  const does = {
    reset: () => {
      setResetAsked(false);
      // A stop refused says only that nothing ran: the clean start is what Reset is.
      view.send({ kind: 'stop' }).finally(() => tell(session, { kind: 'tryAgain' }));
    },
    keep: () => setResetAsked(false),
    tryAgain: () => tell(session, { kind: 'tryAgain' }),
    copy: () => {
      copyText(strip?.copied ?? '');
    },
    takeBuild: () => tell(session, { kind: 'takeBuild' }),
    stay: () => setStayed(offered),
    dismiss: () => setNote(undefined),
    reach: () => view.retry(),
  };
  return {
    message: messageOf(strip, does, question, now.lost),
    stayedBehind,
    askReset: () => setResetAsked(true),
  };
}

/** The modules of the plug-ins' panels listed, asked for once while the list is the same. */
function usePlugged(
  panels: readonly PanelShown[],
  loadPanel: LoadPanel,
  changed: ReadonlyMap<string, number>,
): PanelModules {
  const keys = panels.filter(({ kind }) => kind === 'plugged').map(({ key }) => key);
  const listed = keys.join('\n');
  // One array while the keys are the same: the list is made anew at every render.
  const same = useMemo(() => (listed === '' ? [] : listed.split('\n')), [listed]);
  return usePanelModules(same, loadPanel, changed);
}

/** How what cannot be used is drawn while the session is out of reach. */
const OUT_OF_REACH = 'opacity-55';

/**
 * What marks a part of the frame out of reach while the session is lost: nothing in it takes a
 * press or the focus, since nothing it would send arrives.
 */
const outOfReach = (isLost: boolean): { readonly inert?: true } => (isLost ? { inert: true } : {});

/** The code, where the page holds it, beside the panels. */
function Body({
  session,
  source,
  mode,
  side,
  isLost,
  children,
}: {
  readonly session: BaseSession;
  readonly source: FrameSource;
  readonly mode: Mode;
  readonly side: Side;
  readonly isLost: boolean;
  /** The tabs and the open panels. */
  readonly children: ReactNode;
}): ReactNode {
  const isWeb = mode === 'web';
  const hidden = (which: Side) => (isWeb && side !== which ? 'small:hidden' : '');
  return (
    <main
      {...outOfReach(isLost)}
      className={`grid min-h-0 min-w-0 ${isLost ? OUT_OF_REACH : ''} ${isWeb ? 'grid-cols-[minmax(0,1.3fr)_minmax(430px,1fr)] mid:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)] small:grid-cols-[minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]'}`}
    >
      {'editor' in source ? (
        <section
          aria-label="Code"
          className={`flex min-h-0 min-w-0 flex-col border-line border-r bg-code ${hidden('code')}`}
        >
          <CodePane session={session} source={source} />
        </section>
      ) : null}
      <section
        aria-label="Panels"
        className={`flex min-h-0 min-w-0 flex-col bg-pane ${hidden('panels')}`}
      >
        <div
          className={`grid min-h-0 min-w-0 flex-1 ${isWeb ? 'grid-rows-[auto_minmax(0,1fr)]' : 'grid-cols-[186px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] mid:grid-cols-[minmax(0,1fr)] mid:grid-rows-[auto_minmax(0,1fr)]'}`}
        >
          {children}
        </div>
        <div className="border-line border-t px-3.5 py-2 text-[12.5px] text-mute small:hidden">
          {trust[mode]}
        </div>
      </section>
    </main>
  );
}

const sides = [
  { id: 'code', title: 'Code' },
  { id: 'panels', title: 'Panels' },
] as const;

function FrameBody({ view, loadPanel, source }: FrameProps): ReactNode {
  const now = usePlayground(view);
  const mode: Mode = 'read' in source ? 'local' : 'web';
  const read = 'read' in source ? source.read : undefined;
  const [theme, setTheme] = useTheme();
  const [side, setSide] = usePageState<Side>('side', mode === 'local' ? 'panels' : 'code');
  const say = useSay(view);
  const [open, openPanel] = useOpenPanels(mode);
  const session = baseSessionOf(view, undefined, { read, say });
  const panels = panelsListed(now, read !== undefined);
  const docked = {
    view,
    session,
    modules: usePlugged(panels, loadPanel, now.panels),
  };
  const { message, stayedBehind, askReset } = useMessage(
    view,
    session,
    'editor' in source ? source.question : undefined,
  );
  useAsks(view, mode, openPanel, setSide);
  useReachedNote(now, say);
  const title =
    'editor' in source ? (
      source.examples
    ) : (
      <span className="min-w-0 truncate font-medium text-ink">
        {session.manifest === undefined ? null : programName(session.manifest)}
      </span>
    );
  return (
    <div
      className="@container/frame h-full bg-bg font-sans text-[14px] text-text leading-[1.45] antialiased"
      data-ista-frame=""
      data-mode={mode}
      data-theme={theme}
    >
      <div className="hidden h-full place-items-center p-4 text-center text-ink tiny:grid">
        {TOO_NARROW}
      </div>
      <div className="grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)_auto] overflow-hidden tiny:hidden">
        <div {...outOfReach(now.lost)} className={now.lost ? OUT_OF_REACH : ''}>
          <Header
            onReset={askReset}
            onTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            session={session}
            stayedBehind={stayedBehind}
            theme={theme}
            title={title}
          />
        </div>
        <div>
          {message === undefined || message.isNote ? null : <Strip {...message} />}
          {mode === 'web' ? (
            <div className="hidden border-line border-b px-3 py-2 small:block">
              <Segmented<Side>
                choices={sides}
                chosen={side}
                label="Show"
                onChoose={setSide}
                wide={true}
              />
            </div>
          ) : null}
        </div>
        <Body isLost={now.lost} mode={mode} session={session} side={side} source={source}>
          <Tabs docked={docked} mode={mode} onOpen={openPanel} open={open} panels={panels} />
          <Slots docked={docked} open={open} panels={panels} />
        </Body>
        <div className="relative">
          {message?.isNote ? <Strip {...message} /> : null}
          <div {...outOfReach(now.lost)} className={now.lost ? OUT_OF_REACH : ''}>
            <TimelineBar session={session} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Frame(props: FrameProps): ReactNode {
  const [state] = useState(emptyPageState);
  useEffect(addFonts, []);
  return (
    <PageStateContext value={state}>
      <FrameBody {...props} />
    </PageStateContext>
  );
}

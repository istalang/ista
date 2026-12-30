/**
 * The playground's frame (docs/arch/playground-plugins.md): the page around a session, in
 * its two modes and at its three widths. Header, one message, the body, the timeline.
 *
 * - **The mode is what `source` is:** the project's files edited in the page's own editor (the web
 *   shell's), or only read (`ista dev`'s). Either way the body is the files, the code, the panels
 *   (code/, dock/), as wide each as the person made it (layout/sizes.ts).
 * - **It holds no run state:** everything of the run is the view's. Its own is what a person set
 *   on the page (page-state.ts): the open panels, the theme, what is typed, the position looked
 *   at.
 * - **Widths are the frame's own box:** above 1100px everything; to 760px the files are closed at
 *   first; below, the code or the panels, one at a time; below 360px it says it is too narrow.
 * - What a panel asks to open (`session.open`, a `file:line` link) is done here, once per ask.
 */

import { programName, type View, type Viewed } from '@istalang/ista/playground';
import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button, type ButtonTone } from '../kit/blocks/button.tsx';
import { Segmented } from '../kit/blocks/segmented.tsx';
import { emptyPageState, PageStateContext, usePageState } from '../kit/page-state.ts';
import type { LoadPanel } from '../kit/panel.ts';
import { usePlayground } from '../kit/session/use-playground.ts';
import { type BaseSession, baseSessionOf, tell } from '../view/base-session.ts';
import { copyText } from './clipboard.ts';
import type { CodeLooked } from './code/code-looked.ts';
import { CodePane, type PageCode } from './code/code-pane.tsx';
import type { ExplorerEdits } from './code/explorer/editing.ts';
import { Explorer } from './code/explorer/explorer.tsx';
import { useExplorerOpen } from './code/explorer/explorer-open.ts';
import { ExplorerPlace, ExplorerToggle } from './code/explorer/explorer-place.tsx';
import { deleteQuestion, fileChanges } from './code/file-changes.ts';
import type { OpenFiles } from './code/open-files.ts';
import type { ProjectFiles } from './code/project-files.ts';
import { ReadFile } from './code/reading/read-file.tsx';
import { useReader } from './code/reading/reader.ts';
import type { ReadSource } from './code/reading/use-source.ts';
import { Slots, Tabs } from './dock/dock.tsx';
import { type PanelModules, usePanelModules } from './dock/panel-modules.ts';
import { type PanelShown, panelsListed } from './dock/panels-listed.ts';
import { addFonts } from './fonts.ts';
import { Header } from './header.tsx';
import { Edge } from './layout/edge.tsx';
import { type Mode, type Side, useOpenPanels, useTheme } from './layout/layout.ts';
import { Sized } from './layout/sized.tsx';
import { CONNECTED_AGAIN, type StripDo, type StripShown, stripOf } from './strip.ts';
import { TimelineBar } from './timeline/timeline.tsx';

/** A message drawn under the header: what it says, and what can be done about it. */
interface Message {
  readonly tone: StripShown['tone'];
  readonly words: string;
  readonly actions: readonly {
    readonly title: string;
    readonly tone: ButtonTone;
    readonly press: () => void;
  }[];
}

/** What the page's own source asks the person before it goes on: the frame's one message while it stands. */
export type SourceQuestion = Omit<Message, 'tone'>;

/** The code as a page edits it: its project's files, the editor, and what the page asks of it. */
export interface EditedSource {
  /** The editor, showing the file `open` shows. */
  readonly editor: ReactNode;
  readonly files: ProjectFiles;
  readonly open: OpenFiles;
  /** Shows in the editor the code as the page looks at it: the run's marks, the line stood on. */
  readonly look: (code: CodeLooked) => void;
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

function Strip({ tone, words, actions }: Message): ReactNode {
  return (
    <div
      className={`flex flex-wrap items-center gap-3 border-b px-4 py-2 text-[13.5px] text-ink ${stripTones[tone]}`}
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

/** The page-state key of what a press did, said in the strip. */
const noteKey = 'note';

const TOO_NARROW = 'The playground needs a page at least 360 pixels wide.';

/** Does once what the view was last asked to open: a panel, or a source line. */
function useAsks(
  view: View,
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
      setSide('code');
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
  const [note, setNote] = usePageState<string | undefined>(noteKey, undefined);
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

/** What is asked before a file is deleted, where the person asked to delete one. */
const deleteKey = 'files:delete';

/** The page over the code it edits. */
function EditedPage({
  source: { editor, files, open, look, examples, question },
  ...page
}: Pick<FrameProps, 'view' | 'loadPanel'> & { readonly source: EditedSource }): ReactNode {
  const listed = useSyncExternalStore(files.subscribe, files.get);
  const [asked, setAsked] = usePageState<string | undefined>(deleteKey, undefined);
  const changes = fileChanges(files, open);
  const deleting =
    asked === undefined
      ? undefined
      : deleteQuestion(asked, files, (isDeleted) => {
          setAsked(undefined);
          if (isDeleted) {
            changes.remove(asked);
          }
        });
  return (
    <FrameBody
      {...page}
      code={{ code: editor, open, isEdited: (file) => listed.files.includes(file), look }}
      edits={{ main: files.main, listed, changes, askDelete: setAsked }}
      mode="web"
      question={deleting ?? question}
      title={examples}
    />
  );
}

/** The page over the project's files, which it reads. */
function ReadPage({
  read,
  ...page
}: Pick<FrameProps, 'view' | 'loadPanel'> & { readonly read: ReadSource }): ReactNode {
  const reader = useReader(page.view);
  const { open, look } = reader;
  return (
    <FrameBody
      {...page}
      code={{
        code: <ReadFile read={read} reader={reader} view={page.view} />,
        open,
        isEdited: () => false,
        look,
      }}
      mode="local"
    />
  );
}

/** The files, the code and the panels, side by side; the code or the panels where the page is narrow. */
function Body({
  session,
  code,
  edits,
  mode,
  side,
  isLost,
  children,
}: {
  readonly session: BaseSession;
  readonly code: PageCode;
  readonly edits: ExplorerEdits | undefined;
  readonly mode: Mode;
  readonly side: Side;
  readonly isLost: boolean;
  /** The tabs and the open panels. */
  readonly children: ReactNode;
}): ReactNode {
  const place = useRef<HTMLElement>(null);
  const { isOpen, isDrawer, toggle, give } = useExplorerOpen(place);
  const { shown } = useSyncExternalStore(code.open.subscribe, code.open.get);
  const hidden = (which: Side) => (side === which ? '' : 'small:hidden');
  return (
    <main
      {...outOfReach(isLost)}
      className={`relative flex min-h-0 min-w-0 ${isLost ? OUT_OF_REACH : ''}`}
      ref={place}
    >
      {isOpen ? (
        <ExplorerPlace isDrawer={isDrawer} onLeave={give}>
          <Explorer
            edits={edits}
            onOpened={give}
            open={code.open}
            session={session}
            shown={shown}
          />
        </ExplorerPlace>
      ) : null}
      <section
        aria-label="Code"
        className={`flex min-h-0 min-w-[240px] flex-[1_1_0%] flex-col bg-code small:min-w-0 ${hidden('code')}`}
      >
        <CodePane
          explorer={<ExplorerToggle isOpen={isOpen} onPress={toggle} />}
          page={code}
          session={session}
        />
      </section>
      <Sized
        className={`@container/panels relative flex min-h-0 min-w-[300px] max-w-[62%] flex-[0_1_auto] flex-col border-line border-l bg-pane small:w-full! small:min-w-0 small:max-w-none small:border-l-0 ${hidden('panels')}`}
        label="Panels"
        part="panels"
        unset="w-[43.5%] mid:w-[46%]"
      >
        <Edge part="panels" />
        <div
          className={`grid min-h-0 min-w-0 flex-1 ${mode === 'web' ? 'grid-rows-[auto_minmax(0,1fr)]' : 'grid-cols-[186px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] slim:grid-cols-[minmax(0,1fr)] slim:grid-rows-[auto_minmax(0,1fr)]'}`}
        >
          {children}
        </div>
        <div className="border-line border-t px-3.5 py-2 text-[12.5px] text-mute small:hidden">
          {trust[mode]}
        </div>
      </Sized>
    </main>
  );
}

const sides = [
  { id: 'code', title: 'Code' },
  { id: 'panels', title: 'Panels' },
] as const;

/** What a page is drawn over, whichever its mode: its code, and what is its own of it. */
interface PageOver extends Pick<FrameProps, 'view' | 'loadPanel'> {
  readonly mode: Mode;
  readonly code: PageCode;
  /** What a person changes of the project's files; none where the page only reads them. */
  readonly edits?: ExplorerEdits | undefined;
  readonly question?: SourceQuestion | undefined;
  /** What stands beside the brand; the project's name where the page chooses among nothing. */
  readonly title?: ReactNode;
}

function FrameBody({ view, loadPanel, mode, code, edits, question, title }: PageOver): ReactNode {
  const now = usePlayground(view);
  const [theme, setTheme] = useTheme();
  const [side, setSide] = usePageState<Side>('side', mode === 'local' ? 'panels' : 'code');
  const [, setNote] = usePageState<string | undefined>(noteKey, undefined);
  const [open, openPanel] = useOpenPanels(mode);
  const session = baseSessionOf(view, undefined, { say: setNote });
  const panels = panelsListed(now);
  const docked = {
    view,
    session,
    modules: usePlugged(panels, loadPanel, now.panels),
  };
  const { message, stayedBehind, askReset } = useMessage(view, session, question);
  useAsks(view, openPanel, setSide);
  useReachedNote(now, setNote);
  const project = (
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
            title={title ?? project}
          />
        </div>
        <div>
          {message === undefined ? null : <Strip {...message} />}
          <div className="hidden border-line border-b px-3 py-2 small:block">
            <Segmented<Side>
              choices={sides}
              chosen={side}
              label="Show"
              onChoose={setSide}
              wide={true}
            />
          </div>
        </div>
        <Body code={code} edits={edits} isLost={now.lost} mode={mode} session={session} side={side}>
          <Tabs docked={docked} mode={mode} onOpen={openPanel} open={open} panels={panels} />
          <Slots docked={docked} open={open} panels={panels} />
        </Body>
        <div {...outOfReach(now.lost)} className={now.lost ? OUT_OF_REACH : ''}>
          <TimelineBar session={session} />
        </div>
      </div>
    </div>
  );
}

export function Frame({ source, ...page }: FrameProps): ReactNode {
  const [state] = useState(emptyPageState);
  useEffect(addFonts, []);
  return (
    <PageStateContext value={state}>
      {'editor' in source ? (
        <EditedPage {...page} source={source} />
      ) : (
        <ReadPage {...page} read={source.read} />
      )}
    </PageStateContext>
  );
}

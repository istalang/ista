/**
 * The playground's frame (docs/arch/playground-plugins.md): the page around a session, in
 * either shell and at its three widths. A top bar, one message, then the bar of icons, the side
 * panel and the main area side by side, over the bottom panel.
 *
 * - **One editor in either shell** (`source`): what differs is the shell's to give: whether the
 *   page makes and deletes files (the web shell's) or edits the disk's (`ista dev`'s), and what a
 *   save does. Mod+S is the frame's, so no shell leaves it to the browser.
 * - **It has places, never a list of panels it knows** (places/): every panel says where it
 *   stands, the frame's own two and a plug-in's alike, and nothing here draws one by its id.
 * - **It holds no run state:** everything of the run is the view's. Its own is what a person set
 *   on the page (page-state.ts): what is open at each place, the theme, what is typed, the
 *   position looked at.
 * - **Widths are the frame's own box:** above 1100px everything; to 760px the side panel is shut
 *   at first; below, it is a drawer over the main area; below 360px it says it is too narrow.
 * - What a panel asks to open (`session.open`, a `file:line` link) is done here, once per ask.
 * - **The run's buttons are made once here** (view/pace/controls/run-actions.ts), their keys
 *   bound once, for however many places draw them.
 */

import { programName, type SessionLost, type View } from '@istalang/ista/playground';
import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { emptyPageState, PageStateContext, usePageState } from '../kit/page-state.ts';
import type { LoadPanel } from '../kit/panel.ts';
import { usePlayground } from '../kit/session/use-playground.ts';
import { builtIns } from '../panels/built-in.ts';
import { baseSessionOf } from '../view/base-session.ts';
import { PathsShownContext } from '../view/history/paths-shown.ts';
import { RunActionsGiven, useRunActions, useRunKeys } from '../view/pace/controls/run-actions.ts';
import { usePlaces } from '../view/pace/places-asked.ts';
import { usePageKey } from '../view/page/page-key.ts';
import { addFonts } from './browser/fonts.ts';
import { type CodeLooked, useCodeLooked } from './code/code-looked.ts';
import { CodePane, type EditedCode, type UnsavedFiles } from './code/code-pane.tsx';
import type { ExplorerEdits } from './code/explorer/editing.ts';
import { type DeleteAsked, deleteQuestion, fileChanges } from './code/file-changes.ts';
import type { FilesChanged, FilesHeld } from './code/project-files.ts';
import { useTheme } from './layout/layout.ts';
import { type SourceQuestion, Strip } from './message/message.tsx';
import { useMessage, useReachedNote, useSay, useUnsay } from './message/use-message.ts';
import { framePanels } from './own-panels.ts';
import { BottomPlace } from './places/bottom-place.tsx';
import { FrameOwnGiven } from './places/frame-own.ts';
import { type MainOpen, panelInFront, tabInFront } from './places/main/main-open.ts';
import { mainPanels } from './places/main/main-panels.tsx';
import { DockedGiven } from './places/panel/docked.ts';
import { useFrameGiven } from './places/panel/frame-given.ts';
import { type PanelModules, usePanelModules } from './places/panel/panel-modules.ts';
import { type PanelShown, panelsListed } from './places/panels-listed.ts';
import { panelsPlaced } from './places/panels-placed.ts';
import { type PlacesOpen, usePlacesOpen } from './places/places-open.ts';
import { IconBar } from './places/side/icon-bar.tsx';
import { SidePlace } from './places/side/side-place.tsx';
import { usePathsKept } from './timeline/filter/paths-kept.ts';
import { Header } from './top-bar/header.tsx';

/** The code as a page edits it: its project's files, the editor, and what the page asks of it. */
export interface EditedSource {
  /** The editor, showing the file `open` shows. */
  readonly editor: ReactNode;
  /** The files the page edits. */
  readonly files: FilesHeld;
  /**
   * How the page makes, renames and deletes the project's files; none where it edits those there
   * are and no more (`ista dev`: which files there are is the disk's).
   */
  readonly changes?: FilesChanged;
  readonly open: MainOpen;
  /** Shows in the editor the code as the page looks at it: the run's marks, the line stood on. */
  readonly look: (code: CodeLooked) => void;
  /**
   * Saves `file`, each shell's own doing: written to the disk, or kept as the page keeps every
   * edit. Why it was not saved, where it was not.
   */
  readonly save: EditedCode['save'];
  /** The files edited and not saved; none ever where every edit is kept as it is made. */
  readonly unsaved?: UnsavedFiles;
  readonly examples?: ReactNode;
  readonly question?: SourceQuestion | undefined;
}

export interface FrameProps {
  readonly view: View;
  readonly loadPanel: LoadPanel;
  readonly source: EditedSource;
}

const TOO_NARROW = 'The playground needs a page at least 360 pixels wide.';

/**
 * Does once what the view was last asked to open: a panel, wherever it stands, or a source line.
 * A name that is no panel's is said, as a section under no panel is: nothing asked is dropped.
 */
function useAsks(view: View, { show, leaveDrawer }: PlacesOpen, say: (note: string) => void): void {
  const { opened, source } = usePlayground(view);
  const done = useRef({ opened, source });
  useEffect(() => {
    if (
      opened !== undefined &&
      opened !== done.current.opened &&
      !show(opened.panel, opened.item)
    ) {
      say(`No panel is named “${opened.panel}”.`);
    }
    // The line is in the main area, which a drawer covers.
    if (source !== undefined && source !== done.current.source) {
      leaveDrawer();
    }
    done.current = { opened, source };
  });
}

/** Says once each thing the page has to say of where its panels stand. */
function useStraysSaid(strays: readonly string[], say: (note: string) => void): void {
  const said = strays.join('\n');
  const latest = useRef(say);
  latest.current = say;
  useEffect(() => {
    if (said !== '') {
      latest.current(said);
    }
  }, [said]);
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

/**
 * A part of the frame drawn as `className` says, out of reach while the session is lost: nothing in
 * it takes a press or the focus, since nothing it would send arrives.
 */
const inReach = (lost: SessionLost | undefined, className = '') =>
  lost === undefined ? { className } : { className: `${className} opacity-55`, inert: true };

/** The page-state key of the deletion asked. */
const deleteKey = 'files:delete';

const noneUnsaved: UnsavedFiles = { get: () => none, subscribe: () => () => undefined };
const none: ReadonlySet<string> = new Set();

/** The page over the code it edits. */
function EditedPage({
  source: { editor, files, changes: changed, open, look, save, unsaved, examples, question },
  ...page
}: FrameProps): ReactNode {
  const listed = useSyncExternalStore(files.subscribe, files.get);
  const [asked, setAsked] = usePageState<DeleteAsked | undefined>(deleteKey, undefined);
  const changes = changed && fileChanges(changed, open);
  const deleting =
    changes !== undefined && asked?.of === listed
      ? deleteQuestion(asked, (isDeleted) => {
          setAsked(undefined);
          if (isDeleted) {
            changes.remove(asked.path);
          }
        })
      : undefined;
  return (
    <FrameBody
      {...page}
      code={{
        editor,
        open,
        isEdited: (file) => listed.files.includes(file),
        unsaved: unsaved ?? noneUnsaved,
        save,
        look,
      }}
      edits={
        changed &&
        changes && {
          main: changed.main,
          listed,
          changes,
          askDelete: (path) => setAsked({ path, of: listed }),
        }
      }
      question={question ?? deleting}
      title={examples}
    />
  );
}

/**
 * Saves the file in front as Mod+S is pressed, which a browser then never takes for its own save.
 * Why one was not written is a note about that file: gone once a later save writes it, and once
 * it is unsaved no longer (`useMessage`).
 */
function useSaveKey(
  { open, isEdited, save }: EditedCode,
  say: (note: string, of?: string) => void,
): void {
  const unsay = useUnsay();
  usePageKey('Mod+S', () => {
    const front = tabInFront(open.get());
    if (front?.kind === 'file' && isEdited(front.file)) {
      const { file } = front;
      save(file).then((why) => (why === undefined ? unsay(file) : say(why, file)));
    }
  });
}

/** The page's own panels, the frame's first: Files the first icon, Timeline the first tab below. */
const ownPanels = [...framePanels, ...builtIns];

/** What a page is drawn over: its code, and what is its own of it. */
interface PageOver extends Pick<FrameProps, 'view' | 'loadPanel'> {
  readonly code: EditedCode;
  /** What a person changes of which files the project has; none where that is not the page's. */
  readonly edits?: ExplorerEdits | undefined;
  readonly question?: SourceQuestion | undefined;
  /** What stands beside the brand; the project's name where the page chooses among nothing. */
  readonly title?: ReactNode;
}

function FrameBody({ view, loadPanel, code, edits, question, title }: PageOver): ReactNode {
  const now = usePlayground(view);
  const [theme, setTheme] = useTheme();
  const say = useSay(view);
  const middle = useRef<HTMLElement>(null);
  const session = baseSessionOf(view, undefined, useFrameGiven(say));
  const looked = useCodeLooked(session);
  const panels = panelsListed(ownPanels, now);
  const placed = panelsPlaced(panels, now.standIns);
  const open = usePlacesOpen(placed, middle, code.open);
  const front = panelInFront(useSyncExternalStore(code.open.subscribe, code.open.get));
  const docked = { view, session, modules: usePlugged(panels, loadPanel, now.panels), front };
  const [paths] = usePathsKept();
  // Asked once for the page: the timeline's tracks and every mount of the run's buttons read it.
  const places = usePlaces(session, paths);
  const actions = useRunActions(session, places, paths);
  const unsaved = useSyncExternalStore(code.unsaved.subscribe, code.unsaved.get);
  const { message, askReset } = useMessage(view, session, question, (file) => unsaved.has(file));
  useRunKeys(actions);
  useSaveKey(code, say);
  useAsks(view, open, say);
  useStraysSaid(placed.strays, say);
  useReachedNote(now, say);
  const project = (
    <span className="min-w-0 truncate font-medium text-ink">
      {session.manifest === undefined ? null : programName(session.manifest)}
    </span>
  );
  const own = { page: code, code: looked, edits, places, onFileOpened: open.leaveDrawer };
  return (
    <div
      // Positioned: what covers the whole page (a dialog's scrim) is laid out against it.
      className="@container-size/frame relative h-full bg-bg font-sans text-[14px] text-text leading-[1.45] antialiased"
      data-ista-frame=""
      data-theme={theme}
    >
      <div className="hidden h-full place-items-center p-4 text-center text-ink tiny:grid">
        {TOO_NARROW}
      </div>
      <DockedGiven value={docked}>
        <FrameOwnGiven value={own}>
          <PathsShownContext value={paths}>
            <RunActionsGiven value={actions}>
              <div className="grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)_auto] overflow-hidden tiny:hidden">
                <div {...inReach(now.lost)}>
                  <Header
                    onReset={askReset}
                    onTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    session={session}
                    theme={theme}
                    title={title ?? project}
                  />
                </div>
                <div>{message === undefined || message.isNote ? null : <Strip {...message} />}</div>
                <main {...inReach(now.lost, 'relative flex min-h-0 min-w-0')} ref={middle}>
                  <IconBar open={open} sides={placed.sides} />
                  {open.side === undefined ? null : <SidePlace open={open} side={open.side} />}
                  <section
                    aria-label="Main area"
                    // Its layers are its own (an editor pins lines by a z-index): none stands over the drawer.
                    className="isolate flex min-h-0 min-w-0 flex-[1_1_0%] flex-col bg-code"
                  >
                    <CodePane
                      code={looked}
                      page={code}
                      panels={mainPanels(placed.main, code.open)}
                      session={session}
                    />
                  </section>
                </main>
                <div className="relative">
                  {message?.isNote ? <Strip {...message} /> : null}
                  <div {...inReach(now.lost)}>
                    <BottomPlace open={open} panels={placed.bottom} />
                  </div>
                </div>
              </div>
            </RunActionsGiven>
          </PathsShownContext>
        </FrameOwnGiven>
      </DockedGiven>
    </div>
  );
}

export function Frame({ source, ...page }: FrameProps): ReactNode {
  const [state] = useState(emptyPageState);
  useEffect(addFonts, []);
  return (
    <PageStateContext value={state}>
      <EditedPage {...page} source={source} />
    </PageStateContext>
  );
}
